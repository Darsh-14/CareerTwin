"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  GraduationCap,
  KanbanSquare,
  Mail,
  RefreshCw,
  Send,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { EmailBadge } from "@/components/EmailStatus";
import { Button, Card, Eyebrow, Toast, useHydrated, type ToastMsg } from "@/components/ui";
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
/** Google rejects very long compose URLs (HTTP 400/414). Past this, the body goes via the clipboard instead. */
const GMAIL_URL_MAX = 7500;

const fmtTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function DraftsWorkspace() {
  const hydrated = useHydrated();
  const profile = useApp((s) => s.profile);
  const selected = useApp((s) => s.selected);
  const drafts = useApp((s) => s.drafts);
  const hasOutreach = useApp((s) => Object.keys(s.outreach).some((id) => founderById.has(id)));
  if (!hydrated) {
    return (
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]" aria-hidden>
        <div className="h-64 animate-pulse rounded-xl bg-zinc-200/50" />
        <div className="h-[520px] animate-pulse rounded-xl bg-zinc-200/50" />
      </div>
    );
  }
  if (!profile) {
    return <Empty title="Add your background first" body="Drafts are built from what you and each founder share, so CareerTwin needs your background." href="/onboard" cta="Add background" />;
  }
  const ids = Array.from(new Set([...selected, ...Object.keys(drafts)])).filter((id) => founderById.has(id));
  if (!ids.length) {
    return (
      <Empty
        title="No founders selected yet"
        body="Tick founders on the Founders page, then come back to review an email for each one."
        href="/people"
        cta="Choose founders"
        extra={hasOutreach ? { href: "/pipeline", label: "Open your pipeline" } : undefined}
      />
    );
  }
  return <Workspace profile={profile} ids={ids} />;
}

function Empty({ title, body, href, cta, extra }: { title: string; body: string; href: string; cta: string; extra?: { href: string; label: string } }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
        <Mail className="h-6 w-6" />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-zinc-600">{body}</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Link href={href} className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          {cta} <ArrowRight className="h-4 w-4" />
        </Link>
        {extra && (
          <Link href={extra.href} className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
            <KanbanSquare className="h-4 w-4" /> {extra.label}
          </Link>
        )}
      </div>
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

  const body = drafts[activeId]?.body ?? null;

  return (
    <div className="space-y-4">
      <TestModeBanner email={profile.email} />
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] 2xl:grid-cols-[240px_minmax(0,1fr)_320px]">
        {/* People list: a horizontal strip on small screens, a column from lg up */}
        <Card className="h-fit p-2">
          <Eyebrow className="px-2 py-1.5">
            {ids.length} {ids.length === 1 ? "person" : "people"}
          </Eyebrow>
          <ul className="flex gap-1 overflow-x-auto pb-1 lg:max-h-[70vh] lg:flex-col lg:gap-0.5 lg:overflow-y-auto lg:overflow-x-visible lg:pb-0">
            {ids.map((id) => {
              const m = matches[id];
              const o = outreach[id];
              const st = o?.stage;
              const isActive = id === activeId;
              const removable = (!st || st === "drafted") && selected.includes(id) && !drafts[id];
              return (
                <li key={id} className="group relative shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => setActive(id)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "flex w-full min-w-[200px] items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors lg:min-w-0",
                      isActive ? "bg-brand-50 shadow-[inset_3px_0_0_var(--color-brand-500)]" : "hover:bg-zinc-50",
                    )}
                  >
                    <Avatar name={m.founder.name} size="sm" />
                    <div className="min-w-0 flex-1 pr-5">
                      <p className={cn("truncate text-sm font-medium", isActive && "text-brand-800")}>{m.founder.name}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {m.startup.name}
                        {st && st !== "drafted" ? " · contacted" : o?.testSentAt ? " · test sent" : drafts[id] ? " · edited" : ""}
                      </p>
                    </div>
                    {st && st !== "drafted" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Contacted" />
                    ) : o?.testSentAt ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="Test sent" />
                    ) : null}
                  </button>
                  {removable && (
                    <button
                      type="button"
                      aria-label={`Remove ${m.founder.name} from this list`}
                      onClick={() => setSelected(selected.filter((x) => x !== id))}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 opacity-0 transition-opacity hover:bg-zinc-200 hover:text-zinc-800 focus-visible:opacity-100 group-hover:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>

        <Editor key={activeId} profile={profile} match={matches[activeId]} />
        <div className="lg:col-start-2 2xl:col-start-auto">
          <PersonPanel match={matches[activeId]} body={body ?? compose(profile, matches[activeId]).body} />
        </div>
      </div>
    </div>
  );
}

/** Says plainly, before anything is sent, who will receive it. */
function TestModeBanner({ email }: { email: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
      <p>
        <b className="font-semibold">Test mode.</b> Every send and every Gmail draft goes to <b className="font-semibold">{email || "your own email"}</b>. The
        founder&apos;s address is shown for reference only and is never used.
      </p>
    </div>
  );
}

function Editor({ profile, match }: { profile: UserProfile; match: Match }) {
  const id = match.founder.id;
  const first = match.founder.name.split(" ")[0];
  const stored = useApp((s) => s.drafts[id]);
  const setDraft = useApp((s) => s.setDraft);
  const markSent = useApp((s) => s.markSent);
  const markTestSent = useApp((s) => s.markTestSent);
  const outreach = useApp((s) => s.outreach[id]);
  const [variant, setVariant] = useState(0);
  const generated = useMemo(() => compose(profile, match, variant), [profile, match, variant]);
  const draft: Draft = stored ?? { founderId: id, subject: generated.subject, body: generated.body, factsUsed: generated.factsUsed, generator: "template", updatedAt: "" };
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [sending, setSending] = useState(false);
  const say = (tone: ToastMsg["tone"], text: string) => setToast({ tone, text, id: Date.now() });
  const clearToast = useCallback(() => setToast(null), []);

  const save = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch, updatedAt: new Date().toISOString() });
  const issues = checkClaims(draft.body, profile, match);
  const words = draft.body.trim() ? draft.body.trim().split(/\s+/).length : 0;
  const contacted = Boolean(outreach && outreach.stage !== "drafted");
  // Which of CareerTwin's own phrasings (subject and body) the stored draft is, or -1 if the user changed it.
  const storedVariant = useMemo(() => {
    if (!stored) return -1;
    return [0, 1, 2, 3, 4, 5].findIndex((v) => {
      const c = compose(profile, match, v);
      return c.body === stored.body && c.subject === stored.subject;
    });
  }, [stored, profile, match]);
  // "Edited" = not one of the generated phrasings (so a plain Regenerate never asks, but a changed subject does).
  const edited = Boolean(stored) && storedVariant < 0;

  const regenerate = () => {
    if (edited && !window.confirm("Replace your edited draft with a new phrasing? Your edits will be lost.")) return;
    // Continue from the phrasing on screen; `variant` resets to 0 when switching people and back.
    const nextVariant = (storedVariant >= 0 ? storedVariant : variant) + 1;
    const next = compose(profile, match, nextVariant);
    setVariant(nextVariant);
    setDraft({ founderId: id, subject: next.subject, body: next.body, factsUsed: next.factsUsed, generator: "template", updatedAt: new Date().toISOString() });
    say("ok", "New phrasing, same facts.");
  };

  const openGmail = (fromFallback = false) => {
    save({});
    const full = gmailComposeUrl(profile.email, draft.subject, draft.body);
    const tooLong = full.length > GMAIL_URL_MAX;
    window.open(tooLong ? gmailComposeUrl(profile.email, draft.subject, "") : full, "_blank", "noopener");
    markTestSent(id, "gmail");
    if (tooLong) {
      navigator.clipboard?.writeText(draft.body).then(
        () => say("warn", "This email is too long for a Gmail link, so the body was copied. Paste it into the Gmail window."),
        () => say("warn", "This email is too long for a Gmail link. Use Copy, then paste the body into the Gmail window."),
      );
    } else if (!fromFallback) say("ok", `Opened in Gmail, addressed to ${profile.email || "you"}. Send it to see how it reads in an inbox.`);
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
      // Error pages (proxy, crash) may not be JSON: that is a failed send, not a network error.
      const j: { to?: string; message?: string; error?: string } = await r.json().catch(() => ({}));
      if (r.ok) {
        markTestSent(id, "smtp-test");
        say("ok", `Test email sent to ${j.to || profile.email || "you"}. Check your inbox.`);
      } else if (r.status === 501) {
        say("warn", "Server sending isn't set up (it's optional), so Gmail opened instead, addressed to you.");
        openGmail(true);
      } else if (r.status === 429) {
        say("err", "Too many test sends in the last minute. Wait a minute, or use Open in Gmail.");
      } else {
        say("err", `Send failed: ${j.message ?? j.error ?? `server error ${r.status}`}`);
      }
    } catch {
      say("err", "Network error while sending. Try Open in Gmail instead.");
    } finally {
      setSending(false);
    }
  };

  const markContacted = () => {
    if (!window.confirm(`Mark ${first} as contacted?\n\nDo this once you have emailed ${first} yourself. It starts the follow-up reminders in your pipeline.`)) return;
    markSent(id, "manual");
    say("ok", `${first} moved to Contacted. First follow-up is due in 7 days.`);
  };

  return (
    <Card className="overflow-hidden p-0">
      <div className="divide-y divide-zinc-100 border-b border-zinc-100">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 text-sm">
          <span className="w-16 shrink-0 text-xs font-medium text-zinc-500">To</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
            {profile.email || "your email"} (you)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3 text-sm">
          <span className="w-16 shrink-0 text-xs font-medium text-zinc-500">Founder</span>
          <span className="text-zinc-800">{match.founder.name}</span>
          {match.founder.email && <span className="font-mono text-xs text-zinc-600">{match.founder.email.masked}</span>}
          <EmailBadge email={match.founder.email} />
          <Link href={`/people/${id}`} className="ml-auto text-xs font-medium text-brand-700 hover:underline">
            Profile
          </Link>
        </div>
        <label className="flex items-center gap-3 px-5 py-2.5 text-sm">
          <span className="w-16 shrink-0 text-xs font-medium text-zinc-500">Subject</span>
          <input
            value={draft.subject}
            onChange={(e) => save({ subject: e.target.value })}
            className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 font-medium outline-none hover:border-zinc-200 focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
          />
        </label>
      </div>

      <div className="transition-colors focus-within:bg-brand-50/20">
        <textarea
          value={draft.body}
          onChange={(e) => save({ body: e.target.value })}
          rows={14}
          className="block w-full resize-y border-0 bg-transparent px-5 py-4 text-[15px] leading-relaxed text-zinc-900 outline-none"
          aria-label="Email body"
        />
      </div>

      {issues.length > 0 && (
        <div role="alert" className="mx-5 mb-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <b>Check this:</b> {issues.join(", ")} {issues.length > 1 ? "aren't" : "isn't"} in your profile or {first}&apos;s record. Keep every claim true.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 bg-zinc-50/60 px-4 py-3">
        <span className={cn("mr-auto text-xs", words > 150 ? "font-medium text-amber-700" : "text-zinc-600")}>
          <span className="tabular-nums">{words}</span> words{words > 150 ? " · shorter emails get more replies" : ""}
          {outreach?.testSentAt ? ` · test sent ${fmtTime(outreach.testSentAt)}` : edited ? " · edited" : " · built from shared facts"}
        </span>
        <Button variant="ghost" size="sm" onClick={regenerate} title="Another phrasing, same facts">
          <RefreshCw className="h-4 w-4" /> Regenerate
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
              say("ok", "Copied to clipboard.");
            } catch {
              say("err", "Couldn't copy. Your browser blocked clipboard access; select the text and copy it instead.");
            }
          }}
        >
          <Copy className="h-4 w-4" /> Copy
        </Button>
        <Button variant="secondary" size="sm" onClick={() => openGmail()}>
          <ExternalLink className="h-4 w-4" /> Open in Gmail (to me)
        </Button>
        <Button size="sm" onClick={sendTest} disabled={sending || !draft.body.trim()}>
          <Send className="h-4 w-4" /> {sending ? "Sending…" : outreach?.testSentAt ? "Send test again" : "Send test to me"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 px-5 py-2.5 text-xs text-zinc-600">
        {contacted ? (
          <span className="flex items-center gap-1.5 font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Marked as contacted.{" "}
            <Link href="/pipeline" className="underline">
              See pipeline
            </Link>
          </span>
        ) : (
          <>
            <span>Emailed {first} yourself? Track it in your pipeline.</span>
            <button type="button" onClick={markContacted} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-zinc-800 hover:bg-zinc-100">
              <Check className="h-3.5 w-3.5" /> Mark as contacted
            </button>
          </>
        )}
      </div>
      <Toast toast={toast} onDone={clearToast} />
    </Card>
  );
}

function PersonPanel({ match, body }: { match: Match; body: string }) {
  const { founder: f, startup: s } = match;
  const lower = body.toLowerCase();
  const facts = match.reasons.filter((r) => r.kind !== "hiring");
  // A fact counts as "in the draft" when its distinctive text appears in the current body (so edits are reflected).
  const used = (r: Match["reasons"][number]) =>
    [r.theirFact, r.userFact, r.label].filter((x): x is string => Boolean(x)).some((x) =>
      x
        .toLowerCase()
        .split(/[,·]/)
        .map((t) => t.trim())
        .some((t) => t.length > 2 && lower.includes(t)),
    );
  const usedCount = facts.filter(used).length;
  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-3">
          <Avatar name={f.name} />
          <div className="min-w-0">
            <Link href={`/people/${f.id}`} className="font-semibold hover:underline">
              {f.name}
            </Link>
            <p className="truncate text-xs text-zinc-600">
              {f.role} · {s.name} · {s.city}
            </p>
          </div>
        </div>
        <div className="space-y-2 text-sm">
          {f.education.map((e) => (
            <p key={e.school} className="flex items-center gap-2 text-zinc-700">
              <GraduationCap className="h-4 w-4 shrink-0 text-zinc-500" /> {e.school}
              {e.degree ? <span className="text-zinc-500">· {e.degree}</span> : null}
            </p>
          ))}
          {f.pastCompanies.map((c) => (
            <p key={c.name} className="flex items-center gap-2 text-zinc-700">
              <Briefcase className="h-4 w-4 shrink-0 text-zinc-500" /> {c.name}
              {c.role ? <span className="text-zinc-500">· {c.role}</span> : null}
            </p>
          ))}
          <p className="flex items-center gap-2 text-xs text-zinc-600">
            Checked against: {f.verifiedBy.join(", ")}
          </p>
        </div>
      </Card>
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-zinc-500" /> Facts you can use
          </h3>
          {facts.length > 0 && (
            <span className="text-xs tabular-nums text-zinc-600">
              {usedCount}/{facts.length} in draft
            </span>
          )}
        </div>
        {facts.length === 0 ? (
          <p className="text-xs text-zinc-600">No shared facts. The draft relies on startup fit only.</p>
        ) : (
          <ul className="space-y-3">
            {facts.map((r) => {
              const inDraft = used(r);
              return (
                <li key={r.kind + r.label} className="flex gap-2.5 text-xs">
                  {inDraft ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Used in draft" />
                  ) : (
                    <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" aria-label="Not used yet" />
                  )}
                  <div className="min-w-0">
                    <p className={cn("font-medium", inDraft ? "text-zinc-900" : "text-zinc-700")}>{r.text}</p>
                    {r.userFact && <p className="text-zinc-600">You: {r.userFact}</p>}
                    <p className="text-zinc-600">
                      {r.kind === "domain" || r.kind === "stack" || r.kind === "semantic" ? "Startup" : "Them"}: {r.theirFact}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 rounded-lg bg-zinc-50 p-2.5 text-[11.5px] leading-relaxed text-zinc-600">
          Drafts only use facts listed here. Mention a school or company that isn&apos;t in either record and you&apos;ll get a warning.
        </p>
      </Card>
    </div>
  );
}
