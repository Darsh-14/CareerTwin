import assert from "node:assert/strict";
import { extractFacts } from "../../src/lib/extract";
import { SAMPLE_CV } from "../../src/lib/sample-cv";
import { rankFounders, scoreFounder } from "../../src/lib/match";
import { founders, startupById } from "../../src/lib/data";
import { compose, checkClaims, followUp } from "../../src/lib/compose";
import { emptyProfile } from "../../src/lib/store";
const f = extractFacts(SAMPLE_CV);
const u = { ...emptyProfile, name: f.name!, email: f.email!, education: f.education, companies: f.companies, skills: f.skills, interests: f.interests,
  targetRoles: ["Backend Engineer"], domains: ["Fintech", "AI"], cities: ["Bengaluru"], freeText: "", resumeText: SAMPLE_CV };
const ranked = rankFounders(u);
for (const name of ["Tanmai Gopal", "Vasanth Kamath", "Pratyush Kumar", "Kunal Shah"]) {
  const m = ranked.find((x) => x.founder.name === name)!;
  const c = compose(u, m, 0);
  const words = c.body.split(/\s+/).length;
  console.log(`\n=== ${name} (${m.startup.name}) — ${words} words\nSubject: ${c.subject}\n${c.body}\nFacts: ${c.factsUsed.length}; claim issues: ${JSON.stringify(checkClaims(c.body, u, m))}`);
}
const m = ranked.find((x) => x.founder.name === "Vasanth Kamath")!;
console.log("edited claim check:", checkClaims("I also interned at Google and studied at IIT Bombay.", u, m));

// ── regression checks ──
for (const x of ranked) for (const v of [0, 1, 2]) {
  const c = compose(u, x, v);
  assert.ok(c.subject.trim() && !/undefined|null|  /.test(c.subject + c.body), `${x.founder.name} v${v}: ${c.subject}\n${c.body}`);
  assert.deepEqual(checkClaims(c.body, u, x), [], `${x.founder.name} v${v} flags its own draft`);
}
// Claim checker: whole-word support only, and names ending in punctuation are still detected.
assert.deepEqual(checkClaims("I was at Ola and at UIDAI (Aadhaar).", { ...u, companies: [{ name: "Solarify" }] }, m), ["Ola", "UIDAI (Aadhaar)"]);
// Company hook: "an Amazon", and the pronoun stays "I".
const fa = founders.find((x) => x.pastCompanies.some((c) => c.name === "Amazon"))!;
const ua = { ...emptyProfile, name: "Z Q", companies: [{ name: "Amazon", role: "Intern" }], skills: ["Java"], targetRoles: ["Backend Engineer"] };
const ca = compose(ua, scoreFounder(ua, fa, startupById.get(fa.startupId)!), 0);
assert.match(ca.body, /We share an Amazon connection: I was an Intern at Amazon,/);
// Worked at the startup with no role: no blank role, and the subject doesn't claim "intern".
const f0 = founders[0], s0 = startupById.get(f0.startupId)!;
const u0 = { ...emptyProfile, name: "Z", companies: [{ name: s0.name, role: "" }] };
const c0 = compose(u0, scoreFounder(u0, f0, s0), 0);
assert.ok(c0.body.includes(`I worked at ${s0.name},`) && !/intern/i.test(c0.subject), c0.subject + "\n" + c0.body);
// School hook + shared employer: the employer still appears (proof line), and stack skills aren't dropped by substring.
const fc = founders.find((x) => x.education.length && x.pastCompanies.length)!, sc = startupById.get(fc.startupId)!;
const uc = { ...emptyProfile, name: "Q", education: [{ school: fc.education[0].school }], companies: [{ name: fc.pastCompanies[0].name }], skills: ["Java", ...sc.techStack.filter((t) => t !== "Java")] };
const cc = compose(uc, scoreFounder(uc, fc, sc), 0);
assert.ok(cc.body.includes(`at ${fc.pastCompanies[0].name}`) && cc.body.includes("Java"), cc.body);
// Follow-ups always end with a signature.
assert.ok(followUp({ ...emptyProfile }, "A B", "S", 0).endsWith("—"));
console.log("compose: all assertions passed");
