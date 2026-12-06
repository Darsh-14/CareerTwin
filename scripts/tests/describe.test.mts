import { describe } from "../../src/lib/compose";
import { startups } from "../../src/lib/data";
for (const s of startups) console.log("I'm excited about " + describe(s.name, s.oneLiner) + ".");
