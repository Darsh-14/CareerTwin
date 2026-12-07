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

  if (!hydrated) return <div className="h-64 animate-pulse rounded-xl bg-zinc-200/50" />;

  return (
    <section className="rounded-xl border border-brand-200/70 bg-white p-6 shadow-[0_0_0_4px_var(--color-brand-50)]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <Users className="h-4 w-4 text-brand-600" /> Your common ground
        </h2>
        {match && (
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
              match.score >= 50 ? "bg-emerald-50 text-emerald-700" : match.score >= 30 ? "bg-brand-50 text-brand-700" : "bg-zinc-100 text-zinc-700",
            )}
          >
            Match {match.score}/100
          </span>
        )}
      </div>

      {!profile || !match ? (
        <div className="space-y-3 text-sm text-zinc-600">
          <p>Add your background to see what you share with {f.name.split(" ")[0]}.</p>
          <Link href="/onboard" className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">
            Add background <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          {match.reasons.length === 0 ? (
            <p className="text-sm text-zinc-600">Nothing in common found yet. Adding more detail to your background may help.</p>
          ) : (
            <ul className="space-y-3">
              {match.reasons.map((r) => (
                <li key={r.kind + r.label} className="flex gap-3">
                  <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", PERSONAL.includes(r.kind) ? "bg-emerald-500" : "bg-brand-500")} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-zinc-800">{r.text}</p>
                    {r.userFact && PERSONAL.includes(r.kind) && (
                      <p className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 text-xs text-zinc-600">
                        <span className="font-medium text-zinc-500">You</span> <span>{r.userFact}</span>
                        <span className="font-medium text-zinc-500">Them</span> <span>{r.theirFact}</span>
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-zinc-600">+{r.points}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Shared with you: the best openers</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-500" /> Why the startup fits you</span>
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
