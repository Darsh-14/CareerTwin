"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Mail, Users } from "lucide-react";
import { Button, useHydrated } from "@/components/ui";
import { founderById, startupOf } from "@/lib/data";
import { scoreFounder, type ReasonKind } from "@/lib/match";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const PERSONAL: ReasonKind[] = ["school", "company", "worked-at-startup", "school-family", "interest"];

/** User-specific panel: needs the profile from localStorage, so it renders on the client. */
export function CommonGround({ founderId }: { founderId: string }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const profile = useApp((s) => s.profile);
  const selected = useApp((s) => s.selected);
  const setSelected = useApp((s) => s.setSelected);
  const stage = useApp((s) => s.outreach[founderId]?.stage);
  const f = founderById.get(founderId)!;
  const match = useMemo(() => (profile ? scoreFounder(profile, f, startupOf(f)) : null), [profile, f]);

  if (!hydrated) return <div className="h-64 animate-pulse rounded-2xl bg-zinc-100" />;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <Users className="h-4 w-4 text-zinc-400" /> Common ground
        </h2>
        {match && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Match {match.score}</span>}
      </div>

      {!profile || !match ? (
        <div className="space-y-3 text-sm text-zinc-500">
          <p>Add your background to see what you share with {f.name.split(" ")[0]}.</p>
          <Link href="/onboard">
            <Button size="sm">
              Add background <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {match.reasons.length === 0 ? (
            <p className="text-sm text-zinc-500">Nothing in common found yet. Adding more detail to your background may help.</p>
          ) : (
            <ul className="space-y-3">
              {match.reasons.map((r) => (
                <li key={r.kind + r.label} className="flex gap-3">
                  <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", PERSONAL.includes(r.kind) ? "bg-emerald-500" : "bg-brand-500")} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-zinc-800">{r.text}</p>
                    <p className="text-xs text-zinc-400">+{r.points} pts</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-500">
            Green items are personal connections and make the best openers. Blue items are reasons the startup fits you.
          </p>
          <div className="mt-4 flex gap-2">
            {selected.includes(founderId) ? (
              <Button variant="secondary" size="sm" onClick={() => setSelected(selected.filter((x) => x !== founderId))}>
                <Check className="h-4 w-4" /> Selected
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setSelected([...selected, founderId])}>
                Add to selection
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                if (!selected.includes(founderId)) setSelected([...selected, founderId]);
                router.push(`/drafts?f=${founderId}`);
              }}
            >
              <Mail className="h-4 w-4" /> {stage ? "Open draft" : "Draft email"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
