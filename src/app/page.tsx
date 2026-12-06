import Link from "next/link";
import { ArrowRight, FileText, Users, Mail, KanbanSquare, Sparkles } from "lucide-react";

const STEPS = [
  {
    icon: FileText,
    title: "Add your background",
    body: "Drop your CV and answer four quick questions. CareerTwin pulls out your schools, companies, skills and interests. You can see every fact it read, and edit it.",
  },
  {
    icon: Users,
    title: "Find the right founders",
    body: "Founders from a hand-picked database of Indian startups, ranked by shared background and how well the startup fits you, with the reason shown for each.",
  },
  {
    icon: Mail,
    title: "Review & send",
    body: "Short emails built only from facts you and the founder share. Every line traces back to a source. You edit each one before it is sent.",
  },
  {
    icon: KanbanSquare,
    title: "Track what happens",
    body: "A simple pipeline from sent to replied to meeting, with follow-up reminders on day 7, 14 and 21.",
  },
];

export default function Home() {
  return (
    <div className="flex-1 bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-lg font-semibold tracking-tight">CareerTwin</span>
        </div>
        <nav className="flex items-center gap-6 text-sm text-zinc-600">
          <a href="#how" className="hidden sm:inline hover:text-zinc-900">How it works</a>
          <Link href="/data" className="hidden sm:inline hover:text-zinc-900">Data</Link>
          <Link href="/onboard" className="rounded-lg bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-800">
            Try it out
          </Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-16 pt-20 text-center">
        <p className="mx-auto mb-5 inline-block rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
          For people who want to work at Indian startups
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
          Cold emails to founders,
          <br />
          <span className="text-brand-600">built on what you share.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600">
          CareerTwin finds the Indian startup founders you have the most in common with and drafts a short,
          honest email for each one, from facts you can check.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/onboard"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 font-medium text-white shadow-sm hover:bg-brand-700"
          >
            Upload your CV <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#how" className="rounded-xl border border-zinc-200 px-6 py-3 font-medium text-zinc-700 hover:bg-zinc-50">
            How it works
          </a>
        </div>
      </section>

      <section id="how" className="border-t border-zinc-100 bg-zinc-50/60">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-20 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-semibold text-zinc-400">STEP {i + 1}</span>
              </div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="py-8 text-center text-xs text-zinc-400">
        Built for the Proofr assignment · No API keys, no paid services · Your data stays in your browser · Test sends go only to you
      </footer>
    </div>
  );
}
