"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail, Search, SlidersHorizontal, UserRound } from "lucide-react";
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
  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />;
  if (!profile) {
    return (
      <Card className="flex flex-col items-center gap-3 py-16 text-center">
        <UserRound className="h-10 w-10 text-zinc-300" />
        <p className="font-medium">Add your background first</p>
        <p className="max-w-sm text-sm text-zinc-500">CareerTwin ranks founders by what you have in common, so it needs to know about you.</p>
        <Link href="/onboard">
          <Button>
            Add your background <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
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

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Founders ranked for you" value={ranked.length} />
        <Stat label="Share school or employer with you" value={personalCount} />
        <Stat label="Selected for emails" value={selected.length} />
      </div>

      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search founders or startups" className={cn(inputCls, "pl-9")} />
          </div>
          <SlidersHorizontal className="h-4 w-4 text-zinc-400" />
          <Select value={domain} onChange={setDomain} label="All domains" options={DOMAIN_OPTIONS} />
          <Select value={city} onChange={setCity} label="All cities" options={CITY_OPTIONS.filter((c) => c !== "Remote")} />
          <Select value={stage} onChange={setStage} label="All stages" options={STAGES} />
          <label className="flex items-center gap-2 text-sm text-zinc-600">
            <input type="checkbox" checked={personalOnly} onChange={(e) => setPersonalOnly(e.target.checked)} className="accent-brand-600" />
            Shared background only
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-400">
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
                <th className="w-12 py-3">#</th>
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
                    onClick={() => router.push(`/people/${m.founder.id}`)}
                    className={cn("cursor-pointer border-b border-zinc-50 transition-colors hover:bg-zinc-50", sel.has(m.founder.id) && "bg-brand-50/40")}
                  >
                    <td className="py-3 pl-4" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label={`Select ${m.founder.name}`} className="accent-brand-600" checked={sel.has(m.founder.id)} onChange={() => toggle(m.founder.id)} />
                    </td>
                    <td className="py-3 font-mono text-xs text-zinc-400">{m.rank}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.founder.name} size="sm" />
                        <div>
                          <p className="font-medium text-zinc-900">
                            {m.founder.name}
                            {st && <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-500">{st}</span>}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                            <EmailBadge email={m.founder.email} compact /> {m.founder.role}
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
                        {headlineReasons(m).length === 0 && <span className="text-xs text-zinc-400">Weak match</span>}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <ScoreBar score={m.score} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-12 text-center text-sm text-zinc-400">No founders match these filters.</p>}
        </div>
      </Card>

      {selected.length > 0 && (
        <div className="sticky bottom-20 z-30 flex justify-center md:bottom-6">
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 shadow-lg">
            <span className="text-sm text-zinc-600">{selected.length} selected</span>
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

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white px-5 py-4">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-zinc-500">{label}</p>
    </div>
  );
}

function Select({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: string[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-sm text-zinc-700 outline-none focus:border-brand-500">
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}

export function ScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-zinc-100">
        <div className={cn("h-full rounded-full", score >= 50 ? "bg-emerald-500" : score >= 30 ? "bg-brand-500" : "bg-zinc-300")} style={{ width: `${Math.max(4, score)}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-zinc-500">{score}</span>
    </div>
  );
}
