import { extractFacts } from "../../src/lib/extract";
import { SAMPLE_CV } from "../../src/lib/sample-cv";
import { rankFounders } from "../../src/lib/match";
import { compose, checkClaims } from "../../src/lib/compose";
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
