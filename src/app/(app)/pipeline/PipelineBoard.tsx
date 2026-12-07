"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CalendarCheck, KanbanSquare, MessageSquarePlus, Reply, Archive } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button, Card, useHydrated } from "@/components/ui";
import { founderById, startupOf } from "@/lib/data";
import { followUp } from "@/lib/compose";
import { useApp } from "@/lib/store";
import type { Outreach, OutreachStage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { gmailComposeUrl } from "../drafts/DraftsWorkspace";

const COLUMNS: { stage: OutreachStage; title: string; hint: string; dot: string }[] = [
  { stage: "drafted", title: "Drafted", hint: "Reviewed, not sent yet", dot: "bg-zinc-400" },
  { stage: "sent", title: "Contacted", hint: "Waiting on a reply", dot: "bg-sky-500" },
  { stage: "replied", title: "Replied", hint: "They wrote back", dot: "bg-emerald-500" },
  { stage: "meeting", title: "Meeting", hint: "Chat booked or done", dot: "bg-brand-500" },
  { stage: "closed", title: "Closed", hint: "Offer, pass, or no reply", dot: "bg-zinc-300" },
];

/** The one obvious next move for each stage. */
const NEXT: Partial<Record<OutreachStage, { to: OutreachStage; label: string; icon: typeof Reply; cls: string }>> = {
  sent: { to: "replied", label: "They replied", icon: Reply, cls: "text-emerald-800 hover:bg-emerald-50" },
  replied: { to: "meeting", label: "Meeting booked", icon: CalendarCheck, cls: "text-brand-800 hover:bg-brand-50" },
  meeting: { to: "closed", label: "Close", icon: Archive, cls: "text-zinc-700 hover:bg-zinc-100" },
};
const DAY = 24 * 60 * 60 * 1000;
/** Local midnight of a timestamp: due dates and "days ago" go by calendar day, not by the hour of sending. */
const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** A follow-up shown as "on 14 Dec" is due from the start of 14 Dec, not from the hour the first email went out. */
const isFollowUpDue = (o: Outreach, now: number) => o.stage === "sent" && Boolean(o.followUpDue) && startOfDay(new Date(o.followUpDue!).getTime()) <= now;

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

export function PipelineBoard() {
  const hydrated = useHydrated();
  if (!hydrated) {
    return (
      <div className="flex gap-3 overflow-hidden" aria-hidden>
        {COLUMNS.map((c) => <div key={c.stage} className="h-80 w-[272px] shrink-0 animate-pulse rounded-xl bg-zinc-200/50" />)}
      </div>
    );
  }
  // Rendered only on the client, so reading the clock here never happens during prerender.
  return <Board />;
}

function Board() {
  const outreach = useApp((s) => s.outreach);
  const [now] = useState(() => Date.now());

  const items = Object.values(outreach).filter((o) => founderById.has(o.founderId));
  if (!items.length) {
    return (
      <Card className="flex flex-col items-center gap-3 py-16 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
          <KanbanSquare className="h-6 w-6" />
        </span>
        <p className="font-semibold">Nothing to track yet</p>
        <p className="max-w-sm text-sm text-zinc-600">Draft an email to a founder and it appears here. Mark it as contacted and follow-ups are scheduled for day 7, 14 and 21.</p>
        <Link href="/people">
          <Button>
            Find founders <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </Card>
    );
  }

  const contacted = items.filter((o) => o.stage !== "drafted").length;
  const replies = items.filter((o) => o.stage === "replied" || o.stage === "meeting").length;
  const meetings = items.filter((o) => o.stage === "meeting").length;
  const due = items.filter((o) => isFollowUpDue(o, now)).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Contacted" value={contacted} />
        <Stat label="Reply rate" value={contacted ? `${Math.round((replies / contacted) * 100)}%` : "—"} />
        <Stat label="Meetings" value={meetings} />
        <Stat label="Follow-ups due" value={due} highlight={due > 0} />
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 2xl:grid 2xl:grid-cols-5 2xl:overflow-visible">
        {COLUMNS.map((col) => {
          const cards = items.filter((o) => o.stage === col.stage).sort((a, b) => (b.sentAt ?? "").localeCompare(a.sentAt ?? ""));
          return (
            <section key={col.stage} aria-label={`${col.title}: ${cards.length}`} className="w-[272px] shrink-0 snap-start rounded-xl bg-zinc-100/80 p-2 2xl:w-auto">
              <div className="flex items-center gap-2 px-2 pb-0.5 pt-1.5">
                <span className={cn("h-2 w-2 rounded-full", col.dot)} aria-hidden />
                <h2 className="text-sm font-semibold">{col.title}</h2>
                <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-700 ring-1 ring-zinc-200">{cards.length}</span>
              </div>
              <p className="px-2 pb-2 text-xs text-zinc-500">{col.hint}</p>
              <div className="space-y-2">
                {cards.map((o) => (
                  <PipelineCard key={o.founderId} o={o} now={now} />
                ))}
                {cards.length === 0 && <div className="grid h-16 place-items-center rounded-lg border border-dashed border-zinc-300 text-xs text-zinc-500">Empty</div>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function PipelineCard({ o, now }: { o: Outreach; now: number }) {
  const f = founderById.get(o.founderId)!;
  const s = startupOf(f);
  const profile = useApp((st) => st.profile);
  const setStage = useApp((st) => st.setStage);
  const logFollowUp = useApp((st) => st.logFollowUp);
  const addNote = useApp((st) => st.addNote);
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState("");
  const [followUpOpened, setFollowUpOpened] = useState(false);
  const saveNote = () => {
    if (!note.trim()) return;
    addNote(f.id, note.trim());
    setNote("");
    setNoting(false);
  };
  const next = NEXT[o.stage];
  // Calendar days (round absorbs DST shifts), so "today" always matches the date shown next to it.
  const days = o.sentAt ? Math.max(0, Math.round((startOfDay(now) - startOfDay(new Date(o.sentAt).getTime())) / DAY)) : null;
  const isDue = isFollowUpDue(o, now);
  const idx = COLUMNS.findIndex((c) => c.stage === o.stage);

  return (
    <div
      className={cn(
        "animate-fade rounded-lg border bg-white p-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-colors",
        isDue ? "border-amber-300 shadow-[0_0_0_3px_rgb(251_191_36/0.15)]" : "border-zinc-200 hover:border-zinc-300",
      )}
    >
      <Link href={`/people/${f.id}`} className="group flex items-center gap-2">
        <Avatar name={f.name} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium group-hover:underline">{f.name}</p>
          <p className="truncate text-xs text-zinc-500">
            {f.role} · {s.name}
          </p>
        </div>
      </Link>

      <div className="mt-2 space-y-1 text-xs text-zinc-600">
        {o.sentAt && (
          <p>
            Contacted {fmt(o.sentAt)}
            {days !== null && <span className="text-zinc-500"> · {days === 0 ? "today" : `${days}d ago`}</span>}
          </p>
        )}
        {o.stage === "drafted" && o.testSentAt && (
          <p className="flex items-center gap-1 text-amber-800">
            Test sent to you {fmt(o.testSentAt)}
          </p>
        )}
        {o.stage === "sent" && o.followUpDue && (
          <p className={cn("flex items-center gap-1", isDue && "font-semibold text-amber-700")}>
            <Bell className="h-3 w-3" /> Follow-up #{(o.followUps ?? 0) + 1} {isDue ? "due now" : `on ${fmt(o.followUpDue)}`}
          </p>
        )}
        {o.notes.length > 0 && <p className="line-clamp-2 border-l-2 border-zinc-200 pl-2 text-zinc-600">{o.notes[o.notes.length - 1].text}</p>}
      </div>

      {isDue && profile && !followUpOpened && (
        <Button
          size="sm"
          variant="secondary"
          className="mt-2 w-full border-amber-300"
          title="Opens a follow-up in Gmail, addressed to you (test mode)"
          onClick={() => {
            const body = followUp(profile, f.name, s.name, o.followUps ?? 0);
            window.open(gmailComposeUrl(profile.email, `Re: following up | ${s.name}`, body), "_blank", "noopener");
            setFollowUpOpened(true);
          }}
        >
          Write follow-up #{(o.followUps ?? 0) + 1}
        </Button>
      )}
      {followUpOpened && (
        <div className="mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-950">
          <p>Sent follow-up #{(o.followUps ?? 0) + 1}?</p>
          <div className="mt-1.5 flex gap-1.5">
            <Button
              size="sm"
              className="px-2.5 py-1 text-xs"
              onClick={() => {
                logFollowUp(f.id);
                setFollowUpOpened(false);
              }}
            >
              Yes, log it
            </Button>
            <Button size="sm" variant="ghost" className="px-2.5 py-1 text-xs" onClick={() => setFollowUpOpened(false)}>
              Not yet
            </Button>
          </div>
        </div>
      )}

      {noting && (
        <div className="mt-2 flex gap-1">
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) saveNote();
              if (e.key === "Escape") setNoting(false);
            }}
            placeholder="Add a note…"
            aria-label={`Note about ${f.name}`}
            className="w-full rounded-md border border-zinc-200 px-2 py-1.5 text-xs outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <Button size="sm" className="px-2.5 py-1 text-xs" onClick={saveNote} disabled={!note.trim()}>
            Save
          </Button>
        </div>
      )}

      <div className="mt-2 flex items-center gap-1 border-t border-zinc-100 pt-2">
        {next && (
          <button
            type="button"
            onClick={() => setStage(f.id, next.to)}
            className={cn("flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors", next.cls)}
          >
            <next.icon className="h-3.5 w-3.5" /> {next.label}
          </button>
        )}
        {o.stage === "drafted" && (
          <Link href={`/drafts?f=${f.id}`} className="flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-50">
            Open draft
          </Link>
        )}
        <button
          type="button"
          onClick={() => setNoting((v) => !v)}
          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
          aria-label={`Add a note about ${f.name}`}
          aria-expanded={noting}
        >
          <MessageSquarePlus className="h-4 w-4" />
        </button>
        <select
          value={o.stage}
          onChange={(e) => setStage(f.id, e.target.value as OutreachStage)}
          className="ml-auto min-w-0 max-w-[110px] rounded-md border border-zinc-200 bg-white px-1.5 py-1 text-xs text-zinc-700 outline-none focus:border-brand-500"
          aria-label={`Move ${f.name} to stage`}
        >
          {COLUMNS.map((c) => (
            <option key={c.stage} value={c.stage} disabled={c.stage === "drafted" && idx > 0}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number | string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-xl border bg-white px-5 py-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)]", highlight ? "border-amber-300 bg-amber-50/40" : "border-zinc-200/80")}>
      <p className={cn("text-2xl font-semibold tabular-nums tracking-tight", highlight && "text-amber-800")}>{value}</p>
      <p className="mt-0.5 text-xs text-zinc-600">{label}</p>
    </div>
  );
}
