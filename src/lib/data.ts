import startupsJson from "../../data/startups.json";
import foundersJson from "../../data/founders.json";
import emailsJson from "../../data/emails.json";
import type { Founder, FounderEmail, Startup } from "./types";

// The startup database ships with the app as versioned JSON (built by scripts/build-db.ts).
export const startups = startupsJson as Startup[];
// Founder email results (pattern + masked address + evidence) from scripts/verify-emails.ts.
export const emails = emailsJson as FounderEmail[];
const emailByFounder = new Map(emails.map((e) => [e.founderId, e]));
export const founders = (foundersJson as Founder[]).map((f) => ({ ...f, email: emailByFounder.get(f.id) }));

export const startupById = new Map(startups.map((s) => [s.id, s]));
export const founderById = new Map(founders.map((f) => [f.id, f]));

export function startupOf(f: Founder): Startup {
  return startupById.get(f.startupId)!;
}
