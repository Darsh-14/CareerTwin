"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, KanbanSquare, MessageSquarePlus, Reply } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button, Card, useHydrated } from "@/components/ui";
import { founderById, startupOf } from "@/lib/data";
import { followUp } from "@/lib/compose";
import { useApp } from "@/lib/store";
import type { Outreach, OutreachStage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { gmailComposeUrl } from "../drafts/DraftsWorkspace";

const COLUMNS: { stage: OutreachStage; title: string; hint: string }[] = [
  { stage: "drafted", title: "Drafted", hint: "Reviewed, not sent yet" },
  { stage: "sent", title: "Contacted", hint: "Waiting on a reply" },
  { stage: "replied", title: "Replied", hint: "They wrote back" },
  { stage: "meeting", title: "Meeting", hint: "Chat booked or done" },
  { stage: "closed", title: "Closed", hint: "Offer, pass, or no reply" },
];

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");

export function PipelineBoard() {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-zinc-100" />;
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
        <KanbanSquare className="h-10 w-10 text-zinc-300" />
        <p className="font-medium">Nothing to track yet</p>
        <p className="max-w-sm text-sm text-zinc-500">Draft and send emails to start your pipeline. Every contact you email shows up here.</p>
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
  const due = items.filter((o) => o.stage === "sent" && o.followUpDue && new Date(o.followUpDue).getTime() <= now).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Contacted" value={contacted} />
        <Stat label="Reply rate" value={contacted ? `${Math.round((replies / contacted) * 100)}%` : "—"} />
        <Stat label="Meetings" value={meetings} />
        <Stat label="Follow-ups due" value={due} highlight={due > 0} />
      </div>
      <div className="grid gap-3 overflow-x-auto pb-2 lg:grid-cols-5">
        {COLUMNS.map((col) => {
          const cards = items.filter((o) => o.stage === col.stage).sort((a, b) => (b.sentAt ?? "").localeCompare(a.sentAt ?? ""));
          return (
            <div key={col.stage} className="min-w-[220px] rounded-2xl bg-zinc-100/70 p-2">
              <div className="flex items-baseline justify-between px-2 py-1.5">
                <p className="text-sm font-semibold">{col.title}</p>
                <span className="text-xs text-zinc-400">{cards.length}</span>
              </div>
              <p className="px-2 pb-2 text-[11px] text-zinc-400">{col.hint}</p>
              <div className="space-y-2">
                {cards.map((o) => (
                  <PipelineCard key={o.founderId} o={o} now={now} />
                ))}
              </div>
            </div>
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
  const isDue = o.stage === "sent" && o.followUpDue && new Date(o.followUpDue).getTime() <= now;
  const idx = COLUMNS.findIndex((c) => c.stage === o.stage);

  return (
    <div className={cn("rounded-xl border bg-white p-3 shadow-sm", isDue ? "border-amber-300" : "border-zinc-200")}>
      <Link href={`/people/${f.id}`} className="flex items-center gap-2">
        <Avatar name={f.name} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium hover:underline">{f.name}</p>
          <p className="truncate text-xs text-zinc-500">{s.name}</p>
        </div>
      </Link>

      <div className="mt-2 space-y-1 text-[11px] text-zinc-500">
        {o.sentAt && <p>Sent {fmt(o.sentAt)}{o.sentVia === "smtp-test" ? " (test to self)" : o.sentVia === "gmail" ? " via Gmail" : ""}</p>}
        {o.stage === "sent" && o.followUpDue && (
          <p className={cn("flex items-center gap-1", isDue && "font-semibold text-amber-700")}>
            <Bell className="h-3 w-3" /> Follow-up #{(o.followUps ?? 0) + 1} {isDue ? "due now" : `on ${fmt(o.followUpDue)}`}
          </p>
        )}
        {o.notes.length > 0 && <p className="line-clamp-2 italic">“{o.notes[o.notes.length - 1].text}”</p>}
      </div>

      {isDue && profile && (
        <Button
          size="sm"
          variant="secondary"
          className="mt-2 w-full"
          onClick={() => {
            const body = followUp(profile, f.name, s.name, o.followUps ?? 0);
            window.open(gmailComposeUrl(profile.email, `Re: following up | ${s.name}`, body), "_blank", "noopener");
            logFollowUp(f.id);
          }}
        >
          Send follow-up #{(o.followUps ?? 0) + 1}
        </Button>
      )}

      {noting && (
        <div className="mt-2 flex gap-1">
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && note.trim()) {
                addNote(f.id, note.trim());
                setNote("");
                setNoting(false);
              }
            }}
            placeholder="Add a note, then press Enter"
            className="w-full rounded-md border border-zinc-200 px-2 py-1 text-xs outline-none focus:border-brand-500"
          />
        </div>
      )}

      <div className="mt-2 flex items-center gap-1 border-t border-zinc-100 pt-2">
        {o.stage === "sent" && (
          <button onClick={() => setStage(f.id, "replied")} className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50">
            <Reply className="h-3 w-3" /> They replied
          </button>
        )}
        <button onClick={() => setNoting((v) => !v)} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="Add note">
          <MessageSquarePlus className="h-3.5 w-3.5" />
        </button>
        <select
          value={o.stage}
          onChange={(e) => setStage(f.id, e.target.value as OutreachStage)}
          className="ml-auto rounded-md border border-zinc-200 bg-white px-1 py-0.5 text-[11px] text-zinc-600"
          aria-label="Move to stage"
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
    <div className={cn("rounded-2xl border bg-white px-5 py-4", highlight ? "border-amber-300" : "border-zinc-200")}>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-zinc-500">{label}</p>
    </div>
  );
}
