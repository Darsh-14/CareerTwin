import Link from "next/link";
import {
  ArrowRight,
  AtSign,
  Bell,
  Briefcase,
  CheckCircle2,
  FileText,
  FlaskConical,
  GraduationCap,
  Heart,
  Lock,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { Avatar } from "@/components/Avatar";
import { STATUS_META } from "@/components/EmailStatus";
import { founders, startups } from "@/lib/data";
import { headlineReasons, rankFounders } from "@/lib/match";
import { compose } from "@/lib/compose";
import { sampleProfile } from "@/lib/sample-profile";
import { cn } from "@/lib/utils";
import validation from "../../data/validation-report.json";

// The hero demo is the real pipeline run on the fictional sample CV at build time: nothing in it is mocked up.
const SAMPLE = sampleProfile();
const RANKED = rankFounders(SAMPLE);
const TOP = RANKED.slice(0, 5);
const DRAFT = compose(SAMPLE, TOP[0]);
const PERSONAL = new Set(["school", "company", "worked-at-startup", "school-family", "interest"]);

const STATS = [
  { value: startups.length, label: "Indian startups, picked by hand" },
  { value: founders.length, label: "founders with sourced backgrounds" },
  { value: `${validation.foundersVerified}/${validation.founders}`, label: "founders confirmed by a public source" },
  { value: "0", label: "API keys, paid tools or emails to founders" },
];

const FAQ = [
  {
    q: "Will this email founders on my behalf?",
    a: "No. In test mode every send goes to your own inbox, and the server ignores any other recipient. You read and edit every email before anything leaves.",
  },
  {
    q: "Is my CV uploaded anywhere?",
    a: "No. The PDF is read in your browser with pdf.js. Your profile, drafts and pipeline live in this browser's storage, and Start over clears them.",
  },
  {
    q: "Where do the founders come from?",
    a: "A hand-built list of Indian startups, each founder checked against the company's own site, Wikipedia or press. Every fact shows its source and date.",
  },
  {
    q: "How are founder emails found?",
    a: "Mail records via public DNS, addresses the company publishes on its own pages, the company's address pattern, and a mail-server check where possible. Each email gets a status and a confidence score. The Data page shows all of it.",
  },
  {
    q: "Is the email written by AI?",
    a: "No language model is involved. Each line is built from a fact you and the founder share, and a checker flags any claim that isn't in either record.",
  },
];

export default function Home() {
  return (
    <div className="flex-1 bg-white text-zinc-950">
      {/* Nav */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-1 text-sm text-zinc-600 sm:gap-6">
            <a href="#how" className="hidden hover:text-zinc-950 sm:inline">How it works</a>
            <Link href="/data" className="hidden hover:text-zinc-950 sm:inline">Data</Link>
            <a href="#faq" className="hidden hover:text-zinc-950 sm:inline">FAQ</a>
            <Link href="/onboard" className="rounded-full bg-zinc-950 px-4 py-2 font-medium text-white transition-colors hover:bg-zinc-800">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(0_0_0/0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgb(0_0_0/0.045)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(109_85_246/0.10),transparent)]"
        />

        <div className="relative mx-auto max-w-4xl px-5 pb-14 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="mx-auto inline-flex animate-rise items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-700 shadow-[0_1px_2px_rgb(0_0_0/0.04)] backdrop-blur">
            For people who want to work at Indian startups
          </p>
          <h1 className="mt-6 animate-rise font-display text-[44px] leading-[1.02] tracking-[-0.02em] [animation-delay:60ms] sm:text-6xl md:text-7xl">
            Cold emails to founders,
            <br />
            <em className="text-brand-600">built on what you share.</em>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl animate-rise text-[17px] leading-relaxed text-zinc-600 [animation-delay:120ms] sm:text-lg">
            CareerTwin reads your CV, finds the Indian startup founders you have the most in common with, and drafts a short, honest email
            for each one. Every line comes from a fact you can check.
          </p>
          <div className="mt-8 flex animate-rise flex-col justify-center gap-3 [animation-delay:180ms] sm:flex-row">
            <Link
              href="/onboard"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_8px_24px_-8px_rgb(90_63_230/0.6)] transition-colors hover:bg-brand-700"
            >
              Upload your CV <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/onboard?sample=1"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-zinc-200 bg-white px-6 py-3 font-medium text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
            >
              Try a sample profile
            </Link>
          </div>
          <ul className="mt-7 flex animate-rise flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] text-zinc-600 [animation-delay:240ms]">
            <li className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5 text-zinc-500" /> CV read in your browser</li>
            <li className="flex items-center gap-1.5"><FlaskConical className="h-3.5 w-3.5 text-zinc-500" /> Test sends only to you</li>
            <li className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-zinc-500" /> Every fact has a source</li>
          </ul>
        </div>

        <HeroDemo />
      </section>

      {/* Stats strip */}
      <section aria-label="The database in numbers" className="border-y border-zinc-100 bg-zinc-50/60">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-zinc-200 px-5 sm:px-6 md:grid-cols-4 md:divide-x">
          {STATS.map((s) => (
            <div key={s.label} className="px-4 py-7 text-center md:px-6">
              <p className="font-display text-4xl tabular-nums tracking-tight text-zinc-950">{s.value}</p>
              <p className="mt-1 text-[13px] text-zinc-600">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works: bento of real UI fragments */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-brand-600">How it works</p>
          <h2 className="mt-3 font-display text-4xl leading-tight tracking-tight sm:text-5xl">From your CV to a warm intro in four steps.</h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-6">
          <Tile n={1} title="Add your background" body="Drop your CV and answer four questions. You see every fact CareerTwin read, and you can fix any of it." className="md:col-span-3">
            <div className="space-y-1.5">
              <FactRow icon={GraduationCap} label="Education" value={`${SAMPLE.education[0]?.school ?? ""} · ${SAMPLE.education[0]?.year ?? ""}`} />
              <FactRow icon={Briefcase} label="Companies" value={SAMPLE.companies.map((c) => c.name).join(", ")} />
              <FactRow icon={Wrench} label="Skills" value={SAMPLE.skills.slice(0, 4).join(", ")} />
              <FactRow icon={Heart} label="Interests" value={SAMPLE.interests.slice(0, 3).join(", ")} />
            </div>
          </Tile>
          <Tile n={2} title="Find the right founders" body="Ranked by shared school, employer and interests, and by how well the startup fits. The reason is always shown." className="md:col-span-3">
            <div className="space-y-1.5">
              {TOP.slice(1, 4).map((m, i) => (
                <div key={m.founder.id} className="flex items-center gap-2.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-2 text-[13px]">
                  <span className="w-4 font-mono text-[11px] text-zinc-500">{i + 2}</span>
                  <Avatar name={m.founder.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {m.founder.name} <span className="font-normal text-zinc-500">· {m.startup.name}</span>
                  </span>
                  <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 sm:inline">{headlineReasons(m)[0]?.label}</span>
                </div>
              ))}
            </div>
          </Tile>
          <Tile n={3} title="Review & send" body="A short email built only from facts you share. You edit it, then send a test copy to yourself." className="md:col-span-4">
            <div className="rounded-lg border border-zinc-200/80 bg-white p-4 text-[13px] leading-relaxed">
              <p className="mb-2 flex items-center gap-2 text-xs text-zinc-500">
                <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-900 ring-1 ring-amber-200">To: you (test)</span>
                <span className="truncate">
                  Subject: <b className="font-medium text-zinc-800">{DRAFT.subject}</b>
                </span>
              </p>
              <p className="line-clamp-3 text-zinc-700">{DRAFT.lines[0]?.text}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {DRAFT.factsUsed.slice(0, 3).map((f) => (
                  <span key={f} className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-600">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </Tile>
          <Tile n={4} title="Track what happens" body="Drafted, contacted, replied, meeting. Follow-ups come due on day 7, 14 and 21." className="md:col-span-2">
            <div className="space-y-1.5">
              {["Contacted", "Replied", "Meeting"].map((c, i) => (
                <div key={c} className="flex items-center justify-between rounded-lg border border-zinc-200/80 bg-white px-3 py-2 text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className={cn("h-2 w-2 rounded-full", ["bg-sky-500", "bg-emerald-500", "bg-brand-500"][i])} /> {c}
                  </span>
                  {i === 0 && (
                    <span className="flex items-center gap-1 text-[11px] font-medium text-amber-700">
                      <Bell className="h-3 w-3" /> day 7
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Tile>
        </div>
      </section>

      {/* Honest data */}
      <section className="border-t border-zinc-100 bg-zinc-50/60">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-6 md:grid-cols-2 md:items-center">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-brand-600">Open about the data</p>
            <h2 className="mt-3 font-display text-4xl leading-tight tracking-tight">Every email address comes with a confidence score.</h2>
            <p className="mt-4 text-zinc-600">
              CareerTwin never stores a founder&apos;s full address. It keeps the pattern and the evidence: mail records, addresses the company
              publishes, and a mail-server check where one can run. You see how sure it is before you send.
            </p>
            <Link href="/data" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800">
              See the method and the results for all {founders.length} founders <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-2">
            {(["verified", "likely", "catch-all", "guess"] as const).map((st, i) => (
              <div key={st} className="flex items-center gap-3 rounded-xl border border-zinc-200/80 bg-white px-4 py-3">
                <span className={cn("inline-flex w-24 shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_META[st].cls)}>
                  <AtSign className="h-3 w-3" /> {STATUS_META[st].label}
                </span>
                <span className="flex-1 text-[13px] text-zinc-600">{STATUS_META[st].help}</span>
                <span className="font-mono text-xs tabular-nums text-zinc-500">{["90–95", "55–70", "45", "30"][i]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20 sm:px-6">
        <h2 className="text-center font-display text-4xl tracking-tight">Questions</h2>
        <div className="mt-10 divide-y divide-zinc-200 border-y border-zinc-200">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-zinc-900 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-zinc-200 text-zinc-500 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 pr-10 text-[15px] leading-relaxed text-zinc-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing CTA */}
      <section className="px-5 pb-16 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-zinc-950 px-6 py-16 text-center text-white sm:py-20">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[700px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(109_85_246/0.45),transparent)]"
          />
          <h2 className="relative font-display text-4xl tracking-tight sm:text-5xl">
            Upload your CV and <em className="text-brand-300">meet your founders.</em>
          </h2>
          <p className="relative mx-auto mt-4 max-w-lg text-zinc-300">Two minutes to your first ranked list. No sign-up, and nothing is sent without you.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/onboard" className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-medium text-zinc-950 hover:bg-zinc-100">
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/onboard?sample=1"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3 font-medium text-white hover:bg-white/10"
            >
              Try a sample profile
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-100">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-[13px] text-zinc-500 sm:flex-row sm:px-6">
          <Logo />
          <p>Built for the Proofr assignment · No API keys, no paid services · Test sends go only to you</p>
        </div>
      </footer>
    </div>
  );
}

/** Product preview in the hero: the real ranked list for the sample profile, plus the facts it came from and the first draft. */
function HeroDemo() {
  return (
    <div className="relative mx-auto max-w-6xl animate-rise px-4 pb-20 [animation-delay:320ms] sm:px-6">
      <div className="rounded-2xl border border-zinc-200 bg-white shadow-[0_32px_64px_-24px_rgb(24_24_27/0.25)] ring-1 ring-black/[0.03]">
        {/* Window bar */}
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3">
          <span className="flex gap-1.5" aria-hidden>
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200" />
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-200" />
          </span>
          <span className="mx-auto rounded-md bg-zinc-100 px-3 py-0.5 font-mono text-[11px] text-zinc-500">careertwin / founders</span>
          <span className="hidden text-[11px] text-zinc-500 sm:block">Sample profile · {SAMPLE.name}</span>
        </div>

        <div className="grid md:grid-cols-[250px_minmax(0,1fr)]">
          {/* What CareerTwin read */}
          <aside className="hidden border-r border-zinc-100 p-4 md:block">
            <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
              <FileText className="h-3.5 w-3.5" /> What CareerTwin read
            </p>
            <dl className="space-y-2.5 text-[12.5px]">
              {[
                ["School", SAMPLE.education.map((e) => e.school).join(", ")],
                ["Worked at", SAMPLE.companies.map((c) => c.name).join(", ")],
                ["Skills", SAMPLE.skills.slice(0, 5).join(", ")],
                ["Interests", SAMPLE.interests.slice(0, 4).join(", ")],
                ["Looking for", SAMPLE.targetRoles[0]],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[72px_1fr] gap-2">
                  <dt className="text-zinc-500">{k}</dt>
                  <dd className="font-medium text-zinc-800">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-2 text-[11.5px] font-medium text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" /> {SAMPLE.education.length + SAMPLE.companies.length + SAMPLE.skills.length + SAMPLE.interests.length} facts, all editable
            </p>
          </aside>

          {/* Ranked founders */}
          <div className="min-w-0 p-3 sm:p-4">
            <div className="mb-2 flex items-baseline justify-between px-1">
              <p className="text-sm font-semibold">Founders ranked for {SAMPLE.name.split(" ")[0]}</p>
              <p className="text-[11px] text-zinc-500">
                <span className="font-mono tabular-nums">{RANKED.length}</span> ranked
              </p>
            </div>
            <ol className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200/80">
              {TOP.map((m, i) => (
                <li key={m.founder.id} className={cn("flex items-center gap-3 px-3 py-2.5", i === 0 && "bg-brand-50/50 shadow-[inset_3px_0_0_var(--color-brand-500)]")}>
                  <span className="w-4 text-right font-mono text-[11px] text-zinc-500">{i + 1}</span>
                  <Avatar name={m.founder.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{m.founder.name}</p>
                    <p className="truncate text-[11.5px] text-zinc-500">
                      {m.founder.role} · {m.startup.name}
                    </p>
                  </div>
                  <div className="hidden flex-wrap justify-end gap-1 sm:flex">
                    {headlineReasons(m).map((r) => (
                      <span
                        key={r.kind + r.label}
                        className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", PERSONAL.has(r.kind) ? "bg-emerald-50 text-emerald-700" : "bg-brand-50 text-brand-700")}
                      >
                        {r.label}
                      </span>
                    ))}
                  </div>
                  <div className="flex w-16 items-center gap-1.5">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                      <span className="block h-full rounded-full bg-brand-500" style={{ width: `${m.score}%` }} />
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-600">{m.score}</span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* Floating draft card */}
      <div className="absolute bottom-10 right-10 hidden w-[340px] rotate-[0.6deg] rounded-xl border border-zinc-200 bg-white p-4 shadow-[0_24px_48px_-16px_rgb(24_24_27/0.3)] lg:block">
        <p className="flex items-center justify-between text-[11px] text-zinc-500">
          <span className="font-semibold uppercase tracking-[0.08em]">Draft · {TOP[0].founder.name.split(" ")[0]}</span>
          <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-900 ring-1 ring-amber-200">To: you (test)</span>
        </p>
        <p className="mt-2 text-[13px] font-medium">{DRAFT.subject}</p>
        <p className="mt-1 line-clamp-3 text-[12.5px] leading-relaxed text-zinc-600">{DRAFT.lines[0]?.text}</p>
        <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
          {DRAFT.factsUsed.length} shared facts, no invented claims
        </p>
      </div>
    </div>
  );
}

function Tile({ n, title, body, className, children }: { n: number; title: string; body: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-6", className)}>
      <div className="mb-5 flex-1">{children}</div>
      <p className="font-mono text-[11px] font-medium text-brand-600">0{n}</p>
      <h3 className="mt-1 font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-zinc-600">{body}</p>
    </div>
  );
}

function FactRow({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-200/80 bg-white px-3 py-2 text-[13px]">
      <Icon className="h-4 w-4 shrink-0 text-zinc-500" />
      <span className="w-20 shrink-0 text-zinc-500">{label}</span>
      <span className="truncate font-medium text-zinc-800">{value}</span>
    </div>
  );
}
