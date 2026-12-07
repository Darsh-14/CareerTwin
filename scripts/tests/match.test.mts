import assert from "node:assert/strict";
import { extractFacts } from "../../src/lib/extract";
import { SAMPLE_CV } from "../../src/lib/sample-cv";
import { rankFounders, headlineReasons, canonicalSchool, scoreFounder } from "../../src/lib/match";
import { founders, startupById } from "../../src/lib/data";
import { emptyProfile } from "../../src/lib/store";
const f = extractFacts(SAMPLE_CV);
const u = { ...emptyProfile, name: f.name!, email: f.email!, education: f.education, companies: f.companies, skills: f.skills, interests: f.interests,
  targetRoles: ["Backend Engineer", "ML / AI Engineer"], domains: ["Fintech", "AI"], cities: ["Bengaluru"], freeText: "I write a newsletter on Indian fintech and build LLM side projects", resumeText: SAMPLE_CV };
const ranked = rankFounders(u);
for (const [i, m] of ranked.slice(0, 15).entries())
  console.log(String(i + 1).padStart(2), String(m.score).padStart(3), m.founder.name.padEnd(22), m.startup.name.padEnd(18), "|", headlineReasons(m).map((r) => r.label).join(" ; "));
console.log("…bottom:", ranked.slice(-3).map((m) => `${m.founder.name} ${m.score}`).join(", "));
const pk = ranked.find((m) => m.founder.name === "Pratyush Kumar")!;
console.log(pk.reasons.map((r) => `${r.points} ${r.kind}: ${r.text}`).join("\n"));

// ── regression checks ──
for (const m of [...ranked, ...rankFounders({ ...emptyProfile })]) assert.ok(Number.isFinite(m.score) && m.score >= 0 && m.score <= 100, `${m.founder.name}: ${m.score}`);
assert.equal(canonicalSchool("IIT (BHU) Varanasi"), "IIT (BHU) Varanasi");
assert.equal(canonicalSchool("Indian Institute of Technology Dhanbad"), "IIT (ISM) Dhanbad");
assert.equal(canonicalSchool("ETH Zürich"), "ETH Zurich");
// "Google India" on the founder's side is the same employer as "Google" on the user's.
const gi = founders.find((x) => x.pastCompanies.some((c) => c.name === "Google India"))!;
assert.ok(scoreFounder({ ...emptyProfile, companies: [{ name: "Google" }] }, gi, startupById.get(gi.startupId)!).reasons.some((r) => r.kind === "company"));
// An empty role must not leave a blank where the role goes.
const f0 = founders[0], s0 = startupById.get(f0.startupId)!;
assert.equal(scoreFounder({ ...emptyProfile, companies: [{ name: s0.name, role: "" }] }, f0, s0).reasons.find((r) => r.kind === "worked-at-startup")!.userFact, `Worked at ${s0.name}`);
console.log("match: all assertions passed");
