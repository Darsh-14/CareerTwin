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
            next.followUpDue = new Date(new Date(next.sentAt).getTime() + 7 * DAY).toISOString();
          }
          if (stage !== "sent") next.followUpDue = undefined;
          return { outreach: { ...s.outreach, [founderId]: next } };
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
