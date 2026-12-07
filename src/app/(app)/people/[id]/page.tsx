import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Briefcase, Building2, ExternalLink, GraduationCap, MapPin } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { EmailBadge, STATUS_META } from "@/components/EmailStatus";
import { founderById, founders, startupOf } from "@/lib/data";
import type { VerificationSource } from "@/lib/types";
import { CommonGround } from "./CommonGround";
import { cn } from "@/lib/utils";

export function generateStaticParams() {
  return founders.map((f) => ({ id: f.id }));
}

export async function generateMetadata({ params }: PageProps<"/people/[id]">): Promise<Metadata> {
  const f = founderById.get((await params).id);
  if (!f) return { title: "Founder not found" };
  return { title: `${f.name}, ${f.role} at ${startupOf(f).name}` };
}

const VERIFY_LABEL: Record<VerificationSource, string> = { "company-site": "Company site", wikipedia: "Wikipedia", press: "Press" };

// The id is URL data: reading it inside Suspense keeps the page shell shareable across links (instant navigation).
export default function FounderPage({ params }: PageProps<"/people/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/people" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="h-4 w-4" /> All founders
      </Link>
      <Suspense fallback={<div className="h-[520px] animate-pulse rounded-xl bg-zinc-200/50" />}>
        <FounderProfile params={params} />
      </Suspense>
    </div>
  );
}

async function FounderProfile({ params }: { params: PageProps<"/people/[id]">["params"] }) {
  const { id } = await params;
  const f = founderById.get(id);
  if (!f) notFound();
  const s = startupOf(f);
  const cofounders = founders.filter((x) => x.startupId === s.id && x.id !== f.id);

  return (
    <>
      {/* Header */}
      <div className="flex flex-wrap items-start gap-5 rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
        <Avatar name={f.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{f.name}</h1>
          <p className="text-zinc-600">
            {f.role} · <span className="font-medium text-zinc-900">{s.name}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" /> {f.location}
            </span>
            <span className="inline-flex items-center gap-1">
              Verified via {f.verifiedBy.map((v) => VERIFY_LABEL[v]).join(", ")}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {/* Experience */}
          <section className="rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <Briefcase className="h-4 w-4 text-zinc-500" /> Experience
            </h2>
            <ol className="relative space-y-5 border-l border-zinc-200 pl-6">
              <TimelineItem title={f.role} org={s.name} sub={`${s.founded ? `${s.founded} – present · ` : ""}${s.city}`} current />
              {f.pastCompanies.map((c) => (
                <TimelineItem key={c.name} title={c.role ?? "Previously"} org={c.name} />
              ))}
            </ol>
            {f.highlights.length > 0 && (
              <ul className="mt-5 space-y-2 border-t border-zinc-100 pt-4">
                {f.highlights.map((h) => (
                  <li key={h} className="flex gap-2.5 text-sm text-zinc-700">
                    <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" /> {h}
                  </li>
                ))}
              </ul>
            )}
            {f.pastCompanies.length === 0 && f.highlights.length === 0 && (
              <p className="mt-4 text-xs text-zinc-500">No earlier roles are publicly documented in our sources, so none are shown.</p>
            )}
          </section>

          {/* Education */}
          <section className="rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <h2 className="mb-4 flex items-center gap-2 font-semibold">
              <GraduationCap className="h-4 w-4 text-zinc-500" /> Education
            </h2>
            {f.education.length ? (
              <ul className="space-y-3">
                {f.education.map((e) => (
                  <li key={e.school} className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-zinc-100 text-zinc-500">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-medium">{e.school}</p>
                      {e.degree && <p className="text-xs text-zinc-500">{e.degree}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-500">Not publicly documented in our sources.</p>
            )}
          </section>

          {/* Startup */}
          <section className="rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <h2 className="mb-1 flex items-center gap-2 font-semibold">
              <Building2 className="h-4 w-4 text-zinc-500" /> {s.name}
            </h2>
            <p className="mb-4 text-sm text-zinc-600">{s.oneLiner}</p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
              <Fact k="Stage" v={s.stage} />
              <Fact k="Founded" v={s.founded ? String(s.founded) : "—"} />
              <Fact k="HQ" v={s.city} />
              <Fact k="Sectors" v={s.sectors.join(", ")} />
              {s.investors.length > 0 && <Fact k="Investors" v={s.investors.join(", ")} />}
              {s.techStack.length > 0 && <Fact k="Tech stack" v={s.techStack.join(", ")} />}
            </dl>
            <div className="mt-4 rounded-xl bg-brand-50/60 p-4 text-sm text-brand-900">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-700">Why it&apos;s in the database</p>
              {s.whyIdWorkThere}
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              <a href={s.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                Website <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {s.careersUrl && (
                <a href={s.careersUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                  Careers page <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            {cofounders.length > 0 && (
              <div className="mt-5 border-t border-zinc-100 pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Co-founders</p>
                <div className="flex flex-wrap gap-2">
                  {cofounders.map((c) => (
                    <Link key={c.id} href={`/people/${c.id}`} className="flex items-center gap-2 rounded-full border border-zinc-200 py-1 pl-1 pr-3 text-sm hover:bg-zinc-50">
                      <Avatar name={c.name} size="sm" /> {c.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <CommonGround founderId={f.id} />

          {/* Contact: email found + how sure we are */}
          <section className="rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">Contact</h2>
              <EmailBadge email={f.email} />
            </div>
            {f.email?.masked ? (
              <>
                <p className="font-mono text-sm text-zinc-800">{f.email.masked}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Pattern <span className="font-mono">{f.email.pattern}@{f.email.domain}</span> · {f.email.provider}
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                  <div className={cn("h-full rounded-full", STATUS_META[f.email.status].dot)} style={{ width: `${f.email.confidence}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">{STATUS_META[f.email.status].help}</p>
              </>
            ) : (
              <p className="text-sm text-zinc-500">{f.email ? STATUS_META[f.email.status].help : "Not checked yet."}</p>
            )}
            {f.email && (
              <ul className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
                {f.email.evidence.map((e) => (
                  <li key={e}>• {e}</li>
                ))}
                {f.email.alternatives.length > 0 && <li>• Next patterns to try: {f.email.alternatives.join(", ")}</li>}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-zinc-500">
              Addresses are masked and never stored in full. <Link href="/data" className="text-brand-700 hover:underline">How emails are found and checked</Link>
            </p>
          </section>

          {/* Sources */}
          <section className="rounded-xl border border-zinc-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <h2 className="mb-3 font-semibold">Sources</h2>
            <ul className="space-y-2 text-xs">
              {[...f.sources, ...s.sources]
                .filter((src, i, all) => all.findIndex((x) => x.url === src.url) === i)
                .map((src) => (
                  <li key={src.url} className="flex items-start justify-between gap-2">
                    <a href={src.url} target="_blank" rel="noreferrer" className="break-all text-brand-700 hover:underline">
                      {src.url.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                    <span className="shrink-0 text-zinc-500">{src.accessedOn}</span>
                  </li>
                ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}

function TimelineItem({ title, org, sub, current }: { title: string; org: string; sub?: string; current?: boolean }) {
  return (
    <li className="relative">
      <span className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white ${current ? "bg-brand-600" : "bg-zinc-300"}`} />
      <p className="font-medium">{title}</p>
      <p className="text-sm text-zinc-600">{org}</p>
      {sub && <p className="text-xs text-zinc-500">{sub}</p>}
    </li>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{k}</dt>
      <dd className="text-zinc-800">{v}</dd>
    </div>
  );
}
