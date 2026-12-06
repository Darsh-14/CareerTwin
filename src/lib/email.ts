/**
 * Founder email patterns. The repo stores only pattern + verification evidence, never the full address
 * list (a public list of founders' emails is a spam vector). The address is rebuilt from name + pattern
 * only when it is actually needed (live mode).
 */
export const PATTERNS = ["first", "first.last", "firstlast", "f.last", "flast", "first_last", "firstl", "last"] as const;
export type EmailPattern = (typeof PATTERNS)[number];

/** Prior likelihood of each pattern for startup founders, used when there's no evidence (rough, from common practice). */
export const PATTERN_PRIOR: Record<EmailPattern, number> = {
  first: 0.45, "first.last": 0.2, firstlast: 0.08, "f.last": 0.06, flast: 0.08, first_last: 0.03, firstl: 0.04, last: 0.06,
};

function nameParts(fullName: string) {
  const parts = fullName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const first = parts[0] ?? "";
  // Ignore trailing initials ("Nishanth KS", "Rishikesh SR") when picking a last name.
  const rest = parts.slice(1).filter((p) => p.length > 2);
  const last = rest[rest.length - 1] ?? parts[parts.length - 1] ?? "";
  return { first, last: last === first ? "" : last };
}

export function localPart(fullName: string, pattern: EmailPattern): string | null {
  const { first, last } = nameParts(fullName);
  if (!first) return null;
  if (!last && pattern !== "first") return null;
  switch (pattern) {
    case "first": return first;
    case "first.last": return `${first}.${last}`;
    case "firstlast": return `${first}${last}`;
    case "f.last": return `${first[0]}.${last}`;
    case "flast": return `${first[0]}${last}`;
    case "first_last": return `${first}_${last}`;
    case "firstl": return `${first}${last[0]}`;
    case "last": return last;
  }
}

export function buildAddress(fullName: string, pattern: EmailPattern, domain: string) {
  const lp = localPart(fullName, pattern);
  return lp ? `${lp}@${domain}` : null;
}

/** "vivek@sarvam.ai" → "v••••@sarvam.ai": shown in the UI instead of the full address. */
export function mask(address: string) {
  const [lp, dom] = address.split("@");
  return `${lp[0]}${"•".repeat(Math.max(2, Math.min(6, lp.length - 1)))}@${dom}`;
}

/** Classify a published local part into a pattern, if it looks like a person's address. */
export function inferPattern(local: string): EmailPattern | null {
  const l = local.toLowerCase();
  if (/^[a-z]\.[a-z]{2,}$/.test(l)) return "f.last";
  if (/^[a-z]{2,}\.[a-z]{2,}$/.test(l)) return "first.last";
  if (/^[a-z]{2,}_[a-z]{2,}$/.test(l)) return "first_last";
  return null; // single tokens are ambiguous (first / firstlast / flast); handled by name matching
}

export const ROLE_LOCALS = new Set(
  (
    "hello hi hey contact contactus support help care customercare customer info team careers career jobs hiring hr talent " +
    "recruitment press media pr marketing sales partners partnerships business bd grievance grievances grievanceofficer nodal " +
    "nodalofficer compliance legal privacy dpo security abuse admin billing accounts finance invest investors ir feedback " +
    "founders founder office noreply no-reply donotreply notifications alerts ops operations escalation escalations service " +
    "merchant merchants enterprise developer developers dev api docs community events news newsletter growth product design " +
    "tech engineering it webmaster postmaster mailer bugs bugbounty disclosure responsible-disclosure ombudsman cs csr fraud " +
    "report reports kyc vendor vendors procurement purchase"
  ).split(" "),
);
