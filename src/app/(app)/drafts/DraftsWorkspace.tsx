"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, Copy, ExternalLink, GraduationCap, Briefcase, Mail, RefreshCw, Send, ShieldCheck, Users, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button, Card, inputCls, useHydrated } from "@/components/ui";
import { founderById, startupOf } from "@/lib/data";
import { scoreFounder, type Match } from "@/lib/match";
import { checkClaims, compose } from "@/lib/compose";
import { useApp } from "@/lib/store";
import type { Draft, UserProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

export function gmailComposeUrl(to: string, subject: string, body: string) {
  const e = encodeURIComponent;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(to)}&su=${e(subject)}&body=${e(body)}`;
}

export function DraftsWorkspace() {
  const hydrated = useHydrated();
  const profile = useApp((s) => s.profile);
  const selected = useApp((s) => s.selected);
  const drafts = useApp((s) => s.drafts);
  if (!hydrated) return <div className="h-[520px] animate-pulse rounded-2xl bg-zinc-100" />;
  if (!profile) return <Empty title="Add your background first" body="Drafts are built from what you and each founder share." href="/onboard" cta="Add background" />;
  const ids = Array.from(new Set([...selected, ...Object.keys(drafts)])).filter((id) => founderById.has(id));
  if (!ids.length) return <Empty title="No founders selected yet" body="Pick founders on the People page, then come back to review their emails." href="/people" cta="Choose founders" />;
  return <Workspace profile={profile} ids={ids} />;
}

function Empty({ title, body, href, cta }: { title: string; body: string; href: string; cta: string }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-16 text-center">
      <Mail className="h-10 w-10 text-zinc-300" />
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-zinc-500">{body}</p>
      <Link href={href}>
        <Button>
          {cta} <ArrowRight className="h-4 w-4" />
        </Button>
      </Link>
    </Card>
  );
}

function Workspace({ profile, ids }: { profile: UserProfile; ids: string[] }) {
  const params = useSearchParams();
  const requested = params.get("f");
  const [active, setActive] = useState(requested && ids.includes(requested) ? requested : ids[0]);
  const activeId = ids.includes(active) ? active : ids[0];
  const outreach = useApp((s) => s.outreach);
  const drafts = useApp((s) => s.drafts);
  const selected = useApp((s) => s.selected);
  const setSelected = useApp((s) => s.setSelected);

  const matches = useMemo(() => {
    const out: Record<string, Match> = {};
    for (const id of ids) {
      const f = founderById.get(id)!;
      out[id] = scoreFounder(profile, f, startupOf(f));
    }
    return out;
  }, [ids, profile]);

  return (
    <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
      {/* People list */}
      <Card className="h-fit p-2">
        <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">{ids.length} people</p>
        <ul className="max-h-[70vh] space-y-0.5 overflow-y-auto">
          {ids.map((id) => {
            const m = matches[id];
            const st = outreach[id]?.stage;
            return (
              <li key={id}>
                <button
                  onClick={() => setActive(id)}
                  className={cn("group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left", id === activeId ? "bg-brand-50" : "hover:bg-zinc-50")}
                >
                  <Avatar name={m.founder.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.founder.name}</p>
                    <p className="truncate text-xs text-zinc-500">{m.startup.name}</p>
                  </div>
                  {st && st !== "drafted" ? (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">{st}</span>
                  ) : drafts[id] ? (
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-500">edited</span>
                  ) : null}
                  {!st && selected.includes(id) && (
                    <span
                      role="button"
                      aria-label="Remove from list"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(selected.filter((x) => x !== id));
                      }}
                      className="hidden rounded p-0.5 text-zinc-400 hover:bg-zinc-200 group-hover:block"
                    >
                      <X className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Editor key={activeId} profile={profile} match={matches[activeId]} />
      <PersonPanel match={matches[activeId]} />
    </div>
  );
}

function Editor({ profile, match }: { profile: UserProfile; match: Match }) {
  const id = match.founder.id;
  const stored = useApp((s) => s.drafts[id]);
  const setDraft = useApp((s) => s.setDraft);
  const markSent = useApp((s) => s.markSent);
  const outreach = useApp((s) => s.outreach[id]);
  const [variant, setVariant] = useState(0);
  const generated = useMemo(() => compose(profile, match, variant), [profile, match, variant]);
  const draft: Draft = stored ?? { founderId: id, subject: generated.subject, body: generated.body, factsUsed: generated.factsUsed, generator: "template", updatedAt: "" };
  const [toast, setToast] = useState<{ tone: "ok" | "warn" | "err"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [awaitingGmail, setAwaitingGmail] = useState(false);

  const save = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch, updatedAt: new Date().toISOString() });
  const issues = checkClaims(draft.body, profile, match);
  const words = draft.body.trim().split(/\s+/).length;
  const sent = outreach && outreach.stage !== "drafted";

  const regenerate = () => {
    const next = compose(profile, match, variant + 1);
    setVariant((v) => v + 1);
    setDraft({ founderId: id, subject: next.subject, body: next.body, factsUsed: next.factsUsed, generator: "template", updatedAt: new Date().toISOString() });
  };

  const openGmail = () => {
    save({});
    window.open(gmailComposeUrl(profile.email, draft.subject, draft.body), "_blank", "noopener");
    setAwaitingGmail(true);
  };

  const sendTest = async () => {
    setSending(true);
    save({});
    try {
      const r = await fetch("/api/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: draft.subject, body: draft.body, founderName: match.founder.name }),
      });
      const j = await r.json();
      if (r.ok) {
        markSent(id, "smtp-test");
        setToast({ tone: "ok", text: `Test email sent to ${j.to}. Check your inbox.` });
      } else if (r.status === 501) {
        setToast({ tone: "warn", text: "Server sending isn't set up (optional). Opening Gmail with the email addressed to you instead." });
        openGmail();
      } else {
        setToast({ tone: "err", text: `Send failed: ${j.message ?? j.error}` });
      }
    } catch {
      setToast({ tone: "err", text: "Network error while sending." });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="p-0">
      <div className="space-y-3 border-b border-zinc-100 p-5">
        <div className="flex items-center gap-2 text-sm">
          <span className="w-16 text-zinc-400">To</span>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
            Test mode → {profile.email || "your email"}
          </span>
          <span className="truncate text-xs text-zinc-400">
            (live: {match.founder.email?.masked ?? match.founder.name}
            {match.founder.email ? ` · ${match.founder.email.status} ${match.founder.email.confidence}%` : ""})
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="w-16 text-zinc-400">Subject</span>
          <input value={draft.subject} onChange={(e) => save({ subject: e.target.value })} className={cn(inputCls, "font-medium")} />
        </div>
      </div>

      <textarea
        value={draft.body}
        onChange={(e) => save({ body: e.target.value })}
        rows={16}
        className="block w-full resize-y border-0 px-5 py-4 text-[15px] leading-relaxed outline-none"
        aria-label="Email body"
      />

      {issues.length > 0 && (
        <div className="mx-5 mb-3 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <b>Check this:</b> {issues.join(", ")} {issues.length > 1 ? "aren't" : "isn't"} in your profile or {match.founder.name.split(" ")[0]}&apos;s record. Keep every claim true.
          </p>
        </div>
      )}

      {toast && (
        <div
          className={cn(
            "mx-5 mb-3 rounded-lg p-3 text-sm",
            toast.tone === "ok" && "bg-emerald-50 text-emerald-800",
            toast.tone === "warn" && "bg-amber-50 text-amber-900",
            toast.tone === "err" && "bg-red-50 text-red-800",
          )}
        >
          {toast.text}
        </div>
      )}

      {awaitingGmail && !sent && (
        <div className="mx-5 mb-3 flex items-center justify-between gap-3 rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
          <span>Sent it from Gmail?</span>
          <Button
            size="sm"
            onClick={() => {
              markSent(id, "gmail");
              setAwaitingGmail(false);
              setToast({ tone: "ok", text: "Marked as sent. Follow-up reminder set for day 7." });
            }}
          >
            <Check className="h-4 w-4" /> Mark as sent
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 p-4">
        <span className={cn("mr-auto text-xs", words > 150 ? "text-amber-600" : "text-zinc-400")}>
          {words} words{words > 150 ? ". Shorter emails get more replies." : ""} · {stored?.updatedAt ? "edited" : "generated from shared facts"}
        </span>
        <Button variant="ghost" size="sm" onClick={regenerate} title="Another phrasing, same facts">
          <RefreshCw className="h-4 w-4" /> Regenerate
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
            setToast({ tone: "ok", text: "Copied to clipboard." });
          }}
        >
          <Copy className="h-4 w-4" /> Copy
        </Button>
        <Button variant="secondary" size="sm" onClick={openGmail}>
          <ExternalLink className="h-4 w-4" /> Open in Gmail
        </Button>
        <Button size="sm" onClick={sendTest} disabled={sending || !draft.body.trim()}>
          <Send className="h-4 w-4" /> {sending ? "Sending…" : sent ? "Send test again" : "Send test to me"}
        </Button>
      </div>
    </Card>
  );
}

function PersonPanel({ match }: { match: Match }) {
  const { founder: f, startup: s } = match;
  const facts = useMemo(() => {
    const personal = match.reasons.filter((r) => r.kind !== "hiring");
    return personal;
  }, [match]);
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-3">
          <Avatar name={f.name} />
          <div className="min-w-0">
            <Link href={`/people/${f.id}`} className="font-semibold hover:underline">
              {f.name}
            </Link>
            <p className="truncate text-xs text-zinc-500">
              {f.role} · {s.name} · {s.city}
            </p>
          </div>
        </div>
        <div className="space-y-2 text-sm">
          {f.education.map((e) => (
            <p key={e.school} className="flex items-center gap-2 text-zinc-700">
              <GraduationCap className="h-4 w-4 text-zinc-400" /> {e.school}
              {e.degree ? <span className="text-zinc-400">· {e.degree}</span> : null}
            </p>
          ))}
          {f.pastCompanies.map((c) => (
            <p key={c.name} className="flex items-center gap-2 text-zinc-700">
              <Briefcase className="h-4 w-4 text-zinc-400" /> {c.name}
              {c.role ? <span className="text-zinc-400">· {c.role}</span> : null}
            </p>
          ))}
          <p className="flex items-center gap-2 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Verified: {f.verifiedBy.join(", ")}
          </p>
        </div>
      </Card>
      <Card className="p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4 text-zinc-400" /> Facts this email can use
        </h3>
        {facts.length === 0 ? (
          <p className="text-xs text-zinc-500">No shared facts. The draft relies on startup fit only.</p>
        ) : (
          <ul className="space-y-3">
            {facts.map((r) => (
              <li key={r.kind + r.label} className="text-xs">
                <p className="font-medium text-zinc-800">{r.text}</p>
                {r.userFact && <p className="text-zinc-500">You: {r.userFact}</p>}
                <p className="text-zinc-500">{r.kind === "domain" || r.kind === "stack" || r.kind === "semantic" ? "Startup" : "Them"}: {r.theirFact}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 rounded-lg bg-zinc-50 p-2.5 text-[11px] leading-relaxed text-zinc-500">
          Drafts only use facts listed here. If you add a school or company that isn&apos;t in either record, you&apos;ll get a warning.
        </p>
      </Card>
    </div>
  );
}
