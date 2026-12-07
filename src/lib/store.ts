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
          const now = new Date();
          const next: Outreach = { ...prev, stage };
          if (stage === "sent") {
            next.sentAt = prev.sentAt ?? now.toISOString();
            const n = prev.followUps ?? 0;
            next.followUpDue = n < 3 ? new Date(new Date(next.sentAt).getTime() + 7 * (n + 1) * DAY).toISOString() : undefined;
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
                followUpDue: new Date(new Date(sentAt).getTime() + 7 * DAY).toISOString(),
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
          if (!prev?.sentAt) return {};
          const n = (prev.followUps ?? 0) + 1;
          // Follow-ups on day 7, 14 and 21 after the first email; none after the third.
          const due = n < 3 ? new Date(new Date(prev.sentAt).getTime() + 7 * (n + 1) * DAY).toISOString() : undefined;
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
    { name: "careertwin-v1" },
  ),
);
