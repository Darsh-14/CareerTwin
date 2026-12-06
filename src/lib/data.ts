import startupsJson from "../../data/startups.json";
import foundersJson from "../../data/founders.json";
import type { Founder, Startup } from "./types";

// The startup database ships with the app as versioned JSON (built by scripts/build-db.ts).
export const startups = startupsJson as Startup[];
export const founders = foundersJson as Founder[];

export const startupById = new Map(startups.map((s) => [s.id, s]));
export const founderById = new Map(founders.map((f) => [f.id, f]));

export function startupOf(f: Founder): Startup {
  return startupById.get(f.startupId)!;
}
