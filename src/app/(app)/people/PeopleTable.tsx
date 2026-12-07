"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { EmailBadge } from "@/components/EmailStatus";
import { Button, Card, Chip, inputCls, useHydrated } from "@/components/ui";
import { useApp } from "@/lib/store";
import { headlineReasons, rankFounders, type ReasonKind } from "@/lib/match";
import { CITY_OPTIONS, DOMAIN_OPTIONS } from "@/lib/dictionaries";
import { cn } from "@/lib/utils";

const PERSONAL: ReasonKind[] = ["school", "company", "worked-at-startup", "school-family", "interest"];
const STAGES = ["Seed", "Series A", "Series B", "Series C", "Series D", "Growth", "Bootstrapped"];

export function PeopleTable() {
  const hydrated = useHydrated();
  const profile = useApp((s) => s.profile);
  if (!hydrated) {
    return (
      <div className="space-y-4" aria-hidden>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-[74px] animate-pulse rounded-xl bg-zinc-200/50" />)}
        </div>
        <div className="h-[480px] animate-pulse rounded-xl bg-zinc-200/50" />
      </div>
    );
  }
  if (!profile) {
    return (
      <Card className="flex flex-col items-center gap-3 py-16 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
          <UserRound className="h-6 w-6" />
        </span>
        <p className="font-semibold">Add your background first</p>
        <p className="max-w-sm text-sm text-zinc-600">CareerTwin ranks founders by what you have in common, so it needs to know about you. It takes about two minutes.</p>
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <Link href="/onboard" className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
            Add your background <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/onboard?sample=1" className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
            Try a sample profile
          </Link>
        </div>
      </Card>
    );
  }
  return <Table />;
}

function Table() {
  const router = useRouter();
  const profile = useApp((s) => s.profile)!;
  const selected = useApp((s) => s.selected);
  const setSelected = useApp((s) => s.setSelected);
  const outreach = useApp((s) => s.outreach);
  const ranked = useMemo(() => rankFounders(profile), [profile]);

  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("");
  const [city, setCity] = useState("");
  const [stage, setStage] = useState("");
  const [personalOnly, setPersonalOnly] = useState(false);

  const rows = useMemo(() => {
    const ql = q.toLowerCase();
    return ranked
      .map((m, i) => ({ ...m, rank: i + 1 }))
      .filter(
        (m) =>
          (!ql || `${m.founder.name} ${m.startup.name} ${m.startup.oneLiner}`.toLowerCase().includes(ql)) &&
          (!domain || m.startup.sectors.includes(domain)) &&
          (!city || m.startup.city === city) &&
          (!stage || m.startup.stage === stage) &&
          (!personalOnly || m.reasons.some((r) => PERSONAL.includes(r.kind))),
      );
  }, [ranked, q, domain, city, stage, personalOnly]);

  const sel = new Set(selected);
  const toggle = (id: string) => setSelected(sel.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const allVisibleSelected = rows.length > 0 && rows.every((r) => sel.has(r.founder.id));
  const personalCount = ranked.filter((m) => m.reasons.some((r) => PERSONAL.includes(r.kind))).length;
  const goodEmail = ranked.filter((m) => m.founder.email?.status === "verified" || m.founder.email?.status === "likely").length;
  const filtered = Boolean(q || domain || city || stage || personalOnly);
  const clear = () => {
    setQ("");
    setDomain("");
    setCity("");
    setStage("");
    setPersonalOnly(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Founders ranked for you" value={ranked.length} />
        <Stat label="Share your school, employer or interests" value={personalCount} tone="green" />
        <Stat label="Have a likely or verified email" value={goodEmail} />
      </div>

      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 p-3 sm:p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search founders, startups or what they build"
              aria-label="Search founders"
              className={cn(inputCls, "pl-9")}
            />
          </div>
          <SlidersHorizontal className="hidden h-4 w-4 text-zinc-500 sm:block" aria-hidden />
          <Select value={domain} onChange={setDomain} label="All domains" options={DOMAIN_OPTIONS} />
          <Select value={city} onChange={setCity} label="All cities" options={CITY_OPTIONS.filter((c) => c !== "Remote")} />
          <Select value={stage} onChange={setStage} label="All stages" options={STAGES} />
          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-1 text-sm text-zinc-700">
            <input type="checkbox" checked={personalOnly} onChange={(e) => setPersonalOnly(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            Shared background only
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50/60 px-4 py-2 text-xs text-zinc-600">
          <p aria-live="polite">
            Showing <b className="font-semibold tabular-nums text-zinc-900">{rows.length}</b> of {ranked.length}
            {filtered && (
              <button type="button" onClick={clear} className="ml-2 inline-flex items-center gap-0.5 rounded font-medium text-brand-700 hover:underline">
                <X className="h-3 w-3" /> Clear filters
              </button>
            )}
          </p>
          <p className="flex items-center gap-3">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Shared with you</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-500" /> Fits what you want</span>
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                <th className="w-10 py-3 pl-4">
                  <input
                    type="checkbox"
                    aria-label="Select all visible"
                    className="accent-brand-600"
                    checked={allVisibleSelected}
                    onChange={() =>
                      setSelected(
                        allVisibleSelected
                          ? selected.filter((id) => !rows.some((r) => r.founder.id === id))
                          : Array.from(new Set([...selected, ...rows.map((r) => r.founder.id)])),
                      )
                    }
                  />
                </th>
                <th className="w-12 py-3"><span className="sr-only">Rank</span>#</th>
                <th className="py-3">Founder</th>
                <th className="py-3">Startup</th>
                <th className="hidden py-3 md:table-cell">City</th>
                <th className="py-3">Why you</th>
                <th className="w-28 py-3 pr-4">Match</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const st = outreach[m.founder.id]?.stage;
                return (
                  <tr
                    key={m.founder.id}
                    className={cn(
                      "group relative border-b border-zinc-100 transition-colors hover:bg-zinc-50/80",
                      sel.has(m.founder.id) && "bg-brand-50/50 shadow-[inset_3px_0_0_var(--color-brand-500)] hover:bg-brand-50/70",
                    )}
                  >
                    <td className="relative z-10 py-3 pl-4">
                      <input type="checkbox" aria-label={`Select ${m.founder.name}`} className="h-4 w-4 accent-brand-600" checked={sel.has(m.founder.id)} onChange={() => toggle(m.founder.id)} />
                    </td>
                    <td className="py-3 font-mono text-xs tabular-nums text-zinc-500">{m.rank}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.founder.name} size="sm" />
                        <div>
                          <p className="font-medium text-zinc-900">
                            <Link href={`/people/${m.founder.id}`} className="after:absolute after:inset-0 after:content-[''] group-hover:text-brand-700">
                              {m.founder.name}
                            </Link>
                            {st && <StageChip stage={st} />}
                          </p>
                          <p className="flex items-center gap-2 text-xs text-zinc-500">
                            {m.founder.role} <span aria-hidden className="text-zinc-300">·</span> <EmailBadge email={m.founder.email} compact />
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <p className="font-medium">{m.startup.name}</p>
                      <p className="text-xs text-zinc-500">{m.startup.stage} · {m.startup.sectors.slice(0, 2).join(", ")}</p>
                    </td>
                    <td className="hidden py-3 text-zinc-600 md:table-cell">{m.startup.city}</td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1">
                        {headlineReasons(m).map((r) => (
                          <Chip key={r.kind + r.label} tone={PERSONAL.includes(r.kind) ? "green" : "brand"}>
                            {r.label}
                          </Chip>
                        ))}
                        {headlineReasons(m).length === 0 && <span className="text-xs text-zinc-500">Weak match</span>}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <ScoreBar score={m.score} breakdown={m.reasons.map((x) => `${x.label} +${x.points}`).join("\n")} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-zinc-800">No founders match these filters.</p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={clear}>
                Clear filters
              </Button>
            </div>
          )}
        </div>
      </Card>

      {selected.length > 0 && (
        <div className="sticky bottom-20 z-30 flex justify-center md:bottom-6">
          <div className="flex animate-fade items-center gap-3 rounded-2xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.25)] backdrop-blur">
            <span className="text-sm text-zinc-700"><b className="tabular-nums">{selected.length}</b> selected</span>
            <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
              Clear
            </Button>
            <Button size="sm" onClick={() => router.push("/drafts")}>
              <Mail className="h-4 w-4" /> Draft {selected.length} email{selected.length > 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "green" }) {
  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white px-5 py-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <p className={cn("text-2xl font-semibold tabular-nums tracking-tight", tone === "green" && "text-emerald-700")}>{value}</p>
      <p className="mt-0.5 text-xs text-zinc-600">{label}</p>
    </div>
  );
}

const STAGE_CHIP: Record<string, string> = {
  drafted: "bg-zinc-100 text-zinc-700",
  sent: "bg-sky-50 text-sky-800",
  replied: "bg-emerald-50 text-emerald-800",
  meeting: "bg-brand-50 text-brand-800",
  closed: "bg-zinc-100 text-zinc-600",
};
const STAGE_LABEL: Record<string, string> = { drafted: "Drafted", sent: "Contacted", replied: "Replied", meeting: "Meeting", closed: "Closed" };

export function StageChip({ stage }: { stage: string }) {
  return <span className={cn("ml-2 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold", STAGE_CHIP[stage])}>{STAGE_LABEL[stage] ?? stage}</span>;
}

function Select({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: string[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label.replace("All ", "Filter by ")}
      className={cn(
        "rounded-lg border bg-white px-2.5 py-2 text-sm outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100",
        value ? "border-brand-300 bg-brand-50/50 text-brand-800" : "border-zinc-200 text-zinc-700",
      )}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

export function ScoreBar({ score, breakdown }: { score: number; breakdown?: string }) {
  return (
    <div className="flex items-center gap-2" title={breakdown ? `Match ${score}/100\n${breakdown}` : `Match ${score}/100`}>
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100">
        <div className={cn("h-full rounded-full", score >= 50 ? "bg-emerald-500" : score >= 30 ? "bg-brand-500" : "bg-zinc-300")} style={{ width: `${Math.max(4, score)}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-zinc-700">{score}</span>
      <span className="sr-only">out of 100</span>
    </div>
  );
}
