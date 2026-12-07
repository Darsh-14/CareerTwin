import { AtSign } from "lucide-react";
import type { EmailStatus, FounderEmail } from "@/lib/types";
import { cn } from "@/lib/utils";

export const STATUS_META: Record<EmailStatus, { label: string; cls: string; dot: string; help: string }> = {
  verified: { label: "Verified", cls: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500", help: "Published by the company, or accepted by the mail server on a domain that isn't catch-all." },
  likely: { label: "Likely", cls: "bg-sky-50 text-sky-700", dot: "bg-sky-500", help: "Follows the company's pattern, seen in other published addresses." },
  "catch-all": { label: "Catch-all", cls: "bg-amber-50 text-amber-800", dot: "bg-amber-500", help: "The domain accepts any address, so the mail server can't confirm this one." },
  guess: { label: "Guess", cls: "bg-zinc-100 text-zinc-700", dot: "bg-zinc-400", help: "Most common founder pattern (first@domain), not yet checked. Needs an SMTP probe or a verifier before sending." },
  invalid: { label: "No mail domain", cls: "bg-red-50 text-red-700", dot: "bg-red-500", help: "The website domain has no MX records." },
  unknown: { label: "Unknown", cls: "bg-zinc-100 text-zinc-600", dot: "bg-zinc-300", help: "Not checked yet." },
};

export function EmailBadge({ email, compact }: { email?: FounderEmail; compact?: boolean }) {
  const st = email?.status ?? "unknown";
  const m = STATUS_META[st];
  if (compact) {
    return (
      <span title={`${m.help}`} className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600">
        <span aria-hidden className={cn("inline-block h-1.5 w-1.5 rounded-full", m.dot)} />
        {m.label}
        {email && email.status !== "invalid" ? <span className="tabular-nums text-zinc-500">{email.confidence}%</span> : null}
      </span>
    );
  }
  return (
    <span title={m.help} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", m.cls)}>
      <AtSign className="h-3 w-3" aria-hidden /> {m.label}
      {email && email.status !== "invalid" && <span className="font-normal opacity-80">· {email.confidence}%</span>}
    </span>
  );
}

/** Bar colour for a confidence meter: tracks the status, so a 30% guess never looks "green". */
export function confidenceBarCls(status: EmailStatus | undefined) {
  return STATUS_META[status ?? "unknown"].dot;
}
