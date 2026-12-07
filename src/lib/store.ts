"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Draft, Outreach, OutreachStage, UserProfile } from "./types";

// All user data lives in the browser (localStorage). No server DB, no auth, zero running cost.

export const emptyProfile: UserProfile = {
  name: "",
  email: "",
  education: [],
  companies: [],
  skills: [],
  interests: [],
  targetRoles: [],
  domains: [],
  cities: [],
  freeText: "",
};

interface AppState {
  profile: UserProfile | null;
  drafts: Record<string, Draft>;
  outreach: Record<string, Outreach>;
  selected: string[]; // founder ids chosen for drafting
  setProfile: (p: UserProfile) => void;
  setDraft: (d: Draft) => void;
  setSelected: (ids: string[]) => void;
  setStage: (founderId: string, stage: OutreachStage) => void;
  markSent: (founderId: string, via: NonNullable<Outreach["sentVia"]>) => void;
  /** Records a test copy sent to yourself. Does not move the contact out of "Drafted". */
  markTestSent: (founderId: string, via: "smtp-test" | "gmail") => void;
  logFollowUp: (founderId: string) => void;
  addNote: (founderId: string, text: string) => void;
  reset: () => void;
}

const DAY = 24 * 60 * 60 * 1000;
const STAGES: OutreachStage[] = ["drafted", "sent", "replied", "meeting", "closed"];
const SENT_VIA = ["smtp-test", "gmail", "copy", "manual"] as const;

type Persisted = Pick<AppState, "profile" | "drafts" | "outreach" | "selected">;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x: unknown) => (typeof x === "string" ? x : undefined);
const iso = (x: unknown) => (typeof x === "string" && !Number.isNaN(Date.parse(x)) ? x : undefined);
const arr = <T,>(x: unknown, keep: (v: unknown) => v is T): T[] => (Array.isArray(x) ? x.filter(keep) : []);
const isStr = (v: unknown): v is string => typeof v === "string";

/**
 * localStorage is user-editable and may hold an older or corrupted shape. Anything that doesn't fit the
 * current types is dropped here, so a bad entry can never crash a page that reads the store.
 */
export function sanitizePersisted(raw: unknown): Partial<Persisted> {
  if (!isObj(raw)) return {};
  const out: Partial<Persisted> = {};

  const p = raw.profile;
  out.profile = isObj(p)
    ? {
        ...emptyProfile,
        name: str(p.name) ?? "",
        email: str(p.email) ?? "",
        hometown: str(p.hometown),
        education: arr(p.education, (e): e is UserProfile["education"][number] => isObj(e) && isStr(e.school)),
        companies: arr(p.companies, (c): c is UserProfile["companies"][number] => isObj(c) && isStr(c.name)),
        skills: arr(p.skills, isStr),
        interests: arr(p.interests, isStr),
        targetRoles: arr(p.targetRoles, isStr),
        domains: arr(p.domains, isStr),
        cities: arr(p.cities, isStr),
        freeText: str(p.freeText) ?? "",
        resumeText: str(p.resumeText),
      }
    : null;

  out.drafts = {};
  if (isObj(raw.drafts)) {
    for (const [id, d] of Object.entries(raw.drafts)) {
      if (!isObj(d) || !isStr(d.subject) || !isStr(d.body)) continue;
      out.drafts[id] = {
        founderId: id,
        subject: d.subject,
        body: d.body,
        factsUsed: arr(d.factsUsed, isStr),
        generator: d.generator === "llm" ? "llm" : "template",
        updatedAt: str(d.updatedAt) ?? "",
      };
    }
  }

  out.outreach = {};
  if (isObj(raw.outreach)) {
    for (const [id, o] of Object.entries(raw.outreach)) {
      if (!isObj(o) || !STAGES.includes(o.stage as OutreachStage)) continue;
      const followUps = typeof o.followUps === "number" && Number.isFinite(o.followUps) ? Math.max(0, Math.floor(o.followUps)) : undefined;
      out.outreach[id] = {
        founderId: id,
        stage: o.stage as OutreachStage,
        sentAt: iso(o.sentAt),
        sentVia: SENT_VIA.find((v) => v === o.sentVia),
        testSentAt: iso(o.testSentAt),
        followUpDue: iso(o.followUpDue),
        followUps,
        notes: arr(o.notes, (n): n is Outreach["notes"][number] => isObj(n) && isStr(n.text) && isStr(n.at)),
      };
    }
  }

  out.selected = Array.from(new Set(arr(raw.selected, isStr)));
  return out;
}

/** Follow-ups on day 7, 14 and 21 after the first email; none after the third. */
const nextDue = (sentAt: string, followUps: number) => (followUps < 3 ? new Date(new Date(sentAt).getTime() + 7 * (followUps + 1) * DAY).toISOString() : undefined);

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      profile: null,
      drafts: {},
      outreach: {},
      selected: [],
      setProfile: (profile) => set({ profile }),
      setDraft: (d) =>
        set((s) => ({
          drafts: { ...s.drafts, [d.founderId]: d },
          outreach: s.outreach[d.founderId]
            ? s.outreach
            : { ...s.outreach, [d.founderId]: { founderId: d.founderId, stage: "drafted", notes: [] } },
        })),
      setSelected: (selected) => set({ selected }),
      setStage: (founderId, stage) =>
        set((s) => {
          const prev = s.outreach[founderId] ?? { founderId, stage: "drafted", notes: [] };
          if (prev.stage === stage) return {};
          const now = new Date();
          const next: Outreach = { ...prev, stage };
          // Skipping straight from "drafted" to replied/meeting still means they were emailed: record when.
          if (!prev.sentAt && (stage === "sent" || stage === "replied" || stage === "meeting")) next.sentAt = now.toISOString();
          if (stage === "sent") {
            const n = prev.followUps ?? 0;
            next.followUps = n;
            next.followUpDue = nextDue(next.sentAt!, n);
          } else {
            // Follow-ups stop once the contact leaves "sent" (they replied, met, or it's closed).
            next.followUpDue = undefined;
          }
          return { outreach: { ...s.outreach, [founderId]: next } };
        }),
      markSent: (founderId, via) =>
        set((s) => {
          const prev = s.outreach[founderId] ?? { founderId, stage: "drafted" as const, notes: [] };
          const sentAt = prev.sentAt ?? new Date().toISOString();
          const label = via === "smtp-test" ? "Test email sent to yourself" : via === "gmail" ? "Sent from Gmail" : via === "manual" ? "Marked as contacted" : "Copied and sent manually";
          return {
            outreach: {
              ...s.outreach,
              [founderId]: {
                ...prev,
                stage: "sent",
                sentAt,
                sentVia: via,
                followUps: prev.followUps ?? 0,
                followUpDue: nextDue(sentAt, prev.followUps ?? 0),
                notes: [...prev.notes, { at: new Date().toISOString(), text: label }],
              },
            },
          };
        }),
      markTestSent: (founderId, via) =>
        set((s) => {
          const prev = s.outreach[founderId] ?? { founderId, stage: "drafted" as const, notes: [] };
          const text = via === "smtp-test" ? "Test copy sent to your inbox" : "Test copy opened in Gmail, addressed to you";
          return {
            outreach: { ...s.outreach, [founderId]: { ...prev, testSentAt: new Date().toISOString(), notes: [...prev.notes, { at: new Date().toISOString(), text }] } },
          };
        }),
      logFollowUp: (founderId) =>
        set((s) => {
          const prev = s.outreach[founderId];
          // Only a contact still waiting on a reply, with a follow-up actually scheduled, can log one.
          if (!prev?.sentAt || prev.stage !== "sent" || !prev.followUpDue) return {};
          const n = (prev.followUps ?? 0) + 1;
          const due = nextDue(prev.sentAt, n);
          return {
            outreach: {
              ...s.outreach,
              [founderId]: { ...prev, followUps: n, followUpDue: due, notes: [...prev.notes, { at: new Date().toISOString(), text: `Follow-up #${n} sent` }] },
            },
          };
        }),
      addNote: (founderId, text) =>
        set((s) => {
          const prev = s.outreach[founderId] ?? { founderId, stage: "drafted" as const, notes: [] };
          return {
            outreach: {
              ...s.outreach,
              [founderId]: { ...prev, notes: [...prev.notes, { at: new Date().toISOString(), text }] },
            },
          };
        }),
      reset: () => set({ profile: null, drafts: {}, outreach: {}, selected: [] }),
    }),
    {
      name: "careertwin-v1",
      merge: (persisted, current) => ({ ...current, ...sanitizePersisted(persisted) }),
    },
  ),
);
