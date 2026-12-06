import { extractFacts } from "../../src/lib/extract";
import { SAMPLE_CV } from "../../src/lib/sample-cv";
import { rankFounders, headlineReasons } from "../../src/lib/match";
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
