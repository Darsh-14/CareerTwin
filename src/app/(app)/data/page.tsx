import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Globe, Mail, Search, Server, ShieldCheck, XCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { STATUS_META } from "@/components/EmailStatus";
import { emails, founders, startups } from "@/lib/data";
import validation from "../../../../data/validation-report.json";
import emailReport from "../../../../data/email-report.json";
import type { EmailStatus } from "@/lib/types";

const STEPS = [
  { icon: Globe, title: "Mail domain + provider", body: "MX records via public DNS. No MX means the domain can't receive mail. The provider (Google Workspace, Microsoft 365, …) predicts how verifiable addresses are.", cost: "Free" },
  { icon: Search, title: "Public evidence", body: "Fetch the company's own contact, about, team, press and privacy/terms pages, as robots.txt allows. A founder's published address counts as verified. Other staff addresses (Indian privacy pages often name a grievance officer) reveal the company's pattern, matched against the name printed next to them.", cost: "Free" },
  { icon: Mail, title: "Pattern candidates", body: "first@, first.last@, firstlast@, f.last@, flast@ … ranked by the company's known pattern, then by how common each is among startup founders.", cost: "Free" },
  { icon: Server, title: "SMTP RCPT probe", body: "EHLO → MAIL FROM:<> → RCPT TO → QUIT. Nothing is sent. A random address goes first to detect catch-all domains. Needs outbound port 25, which is blocked on home ISPs and most clouds, so it runs from a small VPS.", cost: "≈ $4–6 / month VPS" },
  { icon: ShieldCheck, title: "Confidence + send safely", body: "Published 95 · SMTP-accepted 90 · company pattern 70 (2+ examples) or 55 (one) · catch-all 45 · guess 30. Before a real campaign: verify the guesses, send in small batches from a warmed-up inbox, and pause if bounces exceed 2%.", cost: "—" },
];

const ORDER: EmailStatus[] = ["verified", "likely", "catch-all", "guess", "invalid"];

export const metadata: Metadata = { title: "Data & emails", description: "How the startup database was built and checked, how founder emails are found and verified, and what it costs." };

export default function Page() {
  const v = validation;
  const r = emailReport;
  const total = r.founders;
  const verifiedFounders = founders.filter((f) => f.verifiedBy.length > 0).length;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Transparency"
        title="Data & founder emails"
        subtitle="How the startup database was built, how founder emails are found and checked, what that costs, and the results on this real sample."
      />

      {/* ───────── Database ───────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">1 · The startup database</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat value={v.startups} label="Indian startups, hand-picked" />
          <Stat value={v.founders} label="founders" />
          <Stat value={`${verifiedFounders}/${v.founders}`} label="founders confirmed by an independent source" />
          <Stat value={v.withCareersPage} label="startups with a live careers page" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="How it was sourced">
            <ul className="space-y-2 text-sm text-zinc-700">
              <li>• <b>Selection:</b> product- and tech-led startups I&apos;d want to work at, across AI, dev tools, fintech, SaaS, space, mobility and consumer, in Bengaluru, Mumbai, Delhi NCR, Chennai, Hyderabad and Patna.</li>
              <li>• <b>Facts:</b> only publicly documented details (company sites, Wikipedia, major press). Anything uncertain is left empty.</li>
              <li>• <b>Checks</b> (<code className="text-xs">npm run db:build</code>): DNS + MX via public resolvers, the company&apos;s own site (robots.txt respected), the Wikipedia API, plus a manual web check with recorded source URLs.</li>
              <li>• <b>What the checks caught:</b> a wrong co-founder name (Sprinto), a wrong college (Khatabook), and unconfirmed details that were then removed.</li>
            </ul>
          </Card>
          <Card title="Verification of founders">
            <Bars
              rows={[
                { label: "Named on the company's own site", n: v.foundersVerifiedBySite, of: v.founders },
                { label: "Wikipedia (company or founder article)", n: v.foundersVerifiedByWikipedia, of: v.founders },
                { label: "Press / official pages (manual check)", n: v.foundersVerifiedByPress, of: v.founders },
                { label: "Two or more sources", n: v.foundersVerifiedBy2Plus, of: v.founders },
              ]}
            />
            <p className="mt-3 text-xs text-zinc-500">
              Domains resolving: {v.dnsOk}/{v.startups} · with MX: {v.withMx}/{v.startups} · site reachable by a polite bot: {v.siteReachable}/{v.startups}
            </p>
          </Card>
        </div>
      </section>

      {/* ───────── Email method ───────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">2 · Finding and checking founder emails</h2>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {STEPS.map(({ icon: Icon, title, body, cost }, i) => (
            <li key={title} className="relative rounded-xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="font-mono text-[11px] font-semibold text-zinc-500">STEP {i + 1}</span>
              </div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">{body}</p>
              <p className="mt-2 inline-block rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-700">{cost}</p>
            </li>
          ))}
        </ol>
        <p className="text-xs text-zinc-500">
          Deliberately not used: harvesting addresses from LinkedIn or GitHub commits (against their terms), and paid finder APIs (the brief asks for free tools). Addresses are stored only as pattern + masked form, so the public repo doesn&apos;t become a founder email list.
        </p>
      </section>

      {/* ───────── Results ───────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">3 · Results on the real sample ({total} founders, {r.startups} startups)</h2>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card title={`Email status · run ${r.generatedOn} in ${r.runtimeSeconds}s · SMTP probe: ${r.smtpProbe}`}>
            <div
              className="flex h-3 overflow-hidden rounded-full bg-zinc-100"
              role="img"
              aria-label={ORDER.map((k) => `${STATUS_META[k].label}: ${r.status[k as keyof typeof r.status]}`).join(", ")}
            >
              {ORDER.map((k) => (
                <div key={k} className={STATUS_META[k].dot} style={{ width: `${(r.status[k as keyof typeof r.status] / total) * 100}%` }} title={`${STATUS_META[k].label}: ${r.status[k as keyof typeof r.status]}`} />
              ))}
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {ORDER.map((k) => (
                <li key={k} className="flex items-start gap-2 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${STATUS_META[k].dot}`} />
                  <span>
                    <b>{r.status[k as keyof typeof r.status]}</b> {STATUS_META[k].label.toLowerCase()}
                    <span className="block text-xs text-zinc-500">{STATUS_META[k].help}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
              <b>Honest read:</b> this run happened on a home connection where outbound port 25 is blocked, so the SMTP step
              didn&apos;t run and most founders sit at &ldquo;pattern guess&rdquo;. The rest of the pipeline did run on real data:
              {" "}{r.pagesFetched} company pages fetched, {r.publishedAddressesAtCompanyDomains} published addresses found at company domains,
              {" "}{r.personStyleAddresses} of them person-style, and company patterns recovered for {r.startupsWithCompanyPattern} startups.
              {" "}{r.providers["Google Workspace"]} of {r.startups} startups use Google Workspace, which rejects unknown recipients, so the probe
              (<code>npm run emails:verify</code> on a port-25 VPS) should turn most guesses into verified or rejected.
            </div>
          </Card>
          <Card title="Mail providers (by startup)">
            <Bars rows={Object.entries(r.providers).map(([label, n]) => ({ label, n: n as number, of: r.startups }))} />
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-zinc-500">Inferred company patterns</p>
            <p className="mt-1 text-sm text-zinc-700">
              {Object.entries(r.foundersByInferredPattern)
                .map(([p, n]) => `${p}@ (${n})`)
                .join(" · ") || "none"}
            </p>
          </Card>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-3">Founder</th>
                <th className="py-3">Startup</th>
                <th className="py-3">Provider</th>
                <th className="py-3">Best address</th>
                <th className="py-3">Status</th>
                <th className="py-3 pr-4">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {emails
                .slice()
                .sort((a, b) => b.confidence - a.confidence)
                .map((e) => {
                  const f = founders.find((x) => x.id === e.founderId)!;
                  const s = startups.find((x) => x.id === f.startupId)!;
                  return (
                    <tr key={e.founderId} className="border-b border-zinc-50 align-top">
                      <td className="px-4 py-2.5">
                        <Link href={`/people/${f.id}`} className="font-medium hover:underline">
                          {f.name}
                        </Link>
                      </td>
                      <td className="py-2.5 text-zinc-600">{s.name}</td>
                      <td className="py-2.5 text-zinc-600">{e.provider}</td>
                      <td className="py-2.5 font-mono text-xs">{e.masked ?? "—"}</td>
                      <td className="py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_META[e.status].cls}`}>
                          {STATUS_META[e.status].label} · {e.confidence}%
                        </span>
                      </td>
                      <td className="max-w-md py-2.5 pr-4 text-xs text-zinc-500">{e.evidence.slice(1).join(" · ") || e.evidence[0]}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ───────── Cost ───────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">4 · What it costs per 1,000 founders</h2>
        <div className="overflow-x-auto rounded-xl border border-zinc-200/80 bg-white shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-left text-xs uppercase tracking-wide text-zinc-500">
                <th className="px-4 py-3">Approach</th>
                <th className="py-3">What you pay</th>
                <th className="py-3">≈ per 1,000 founders</th>
                <th className="py-3 pr-4">Trade-off</th>
              </tr>
            </thead>
            <tbody className="align-top">
              <CostRow
                name="This pipeline (DNS + public pages + SMTP probe)"
                pay="$0 software. A VPS with port 25 open, ≈ $4–6/month. ~500 domains × ~9 RCPT checks takes about 1 hour."
                per="≈ $5 (one VPS month; marginal ≈ $0)"
                trade="Can't resolve catch-all domains. The IP needs care to avoid blocklists."
                highlight
              />
              <CostRow
                name="+ paid verifier on the leftovers"
                pay="ZeroBounce / NeverBounce-class tools, roughly $0.003–0.02 per check depending on volume"
                per="≈ $3–8 for ~400 leftover top candidates"
                trade="Also inconclusive on catch-all domains"
              />
              <CostRow name="Hunter (finder + verifier)" pay="1 credit per email found. Starter ≈ $34/mo annual for 2,000 credits; Growth ≈ $104/mo for 10,000" per="≈ $10–34" trade="Coverage of small Indian startups varies. Data is third-party." />
              <CostRow name="Apollo" pay="≈ $49–119 per seat/month. ~1 credit per email" per="≈ $49+ (one seat)" trade="Bundled database and sequencing. Credit rules change often." />
            </tbody>
          </table>
        </div>
        <p className="text-xs text-zinc-500">
          <b>Recommendation:</b> this pipeline first (≈ $5), then a paid verifier only on what&apos;s still unresolved. That comes to about <b>$10 per 1,000 founders</b>, plus roughly 2 hours of human spot checks. Vendor prices come from public pricing pages and third-party guides as of Dec 2026 and vary by plan and volume.
        </p>
      </section>
    </div>
  );
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white px-5 py-4">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-zinc-500">{label}</p>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
      <p className="mb-3 text-sm font-semibold">{title}</p>
      {children}
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; n: number; of: number }[] }) {
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-zinc-600">{r.label}</span>
            <span className="tabular-nums text-zinc-500">
              {r.n}/{r.of}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${(r.n / r.of) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function CostRow({ name, pay, per, trade, highlight }: { name: string; pay: string; per: string; trade: string; highlight?: boolean }) {
  return (
    <tr className={highlight ? "bg-emerald-50/50" : ""}>
      <td className="px-4 py-3 font-medium">
        <span className="inline-flex items-center gap-1.5">
          {highlight ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-zinc-300" />}
          {name}
        </span>
      </td>
      <td className="py-3 text-zinc-600">{pay}</td>
      <td className="py-3 font-semibold">{per}</td>
      <td className="py-3 pr-4 text-zinc-500">{trade}</td>
    </tr>
  );
}
