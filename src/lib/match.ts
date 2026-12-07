/**
 * Ranks founders for a user and explains why.
 *
 * score = Σ weight × component, each component in [0,1]:
 *   education 0.28 · companies 0.20 · domain fit 0.20 · stack/skills 0.10 · semantic (TF-IDF) 0.10
 *   · role fit 0.05 · city 0.04 · interests 0.03   (+ small signals: careers page live)
 *
 * Every non-zero component yields a Reason carrying the exact user fact and founder fact it rests on.
 * The email composer only uses these reasons, so each claim in an email traces back to two sources.
 */
import { founders, startupById } from "./data";
import { SCHOOL_ALIASES } from "./dictionaries";
import type { Founder, Startup, UserProfile } from "./types";

export type ReasonKind = "school" | "school-family" | "company" | "worked-at-startup" | "domain" | "stack" | "semantic" | "role" | "city" | "interest" | "hiring";

export interface Reason {
  kind: ReasonKind;
  /** Short label for chips, e.g. "IIT Kharagpur". */
  label: string;
  /** Full sentence shown on the profile. */
  text: string;
  /** What on the user's side this rests on, and what on the founder/startup side. */
  userFact: string;
  theirFact: string;
  points: number; // contribution to the 0–100 score
}

export interface Match {
  founder: Founder;
  startup: Startup;
  score: number; // 0–100
  reasons: Reason[];
}

const W = { school: 28, company: 20, domain: 20, stack: 10, semantic: 10, role: 5, city: 4, interest: 3, hiring: 2 };

// ───────────── normalisation ─────────────
// Drop the accents NFKD splits off ("Zürich" → "zurich"), rather than turning them into word breaks ("zu rich").
const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const ALIAS_TO_SCHOOL = new Map<string, string>();
for (const [canon, aliases] of Object.entries(SCHOOL_ALIASES)) {
  ALIAS_TO_SCHOOL.set(norm(canon), canon);
  for (const a of aliases) ALIAS_TO_SCHOOL.set(norm(a), canon);
}
export function canonicalSchool(s: string) {
  const n = norm(s);
  const iit = n.match(/^(?:iit|indian institute of technology)\s+(.+)$/);
  if (iit) {
    // Same names the extractor emits, not "IIT Bhu Varanasi".
    if (/^(?:bhu\b|varanasi$)/.test(iit[1])) return "IIT (BHU) Varanasi";
    if (/^(?:ism\b|dhanbad$)/.test(iit[1])) return "IIT (ISM) Dhanbad";
    return `IIT ${iit[1].replace(/\b\w/g, (c) => c.toUpperCase())}`;
  }
  return ALIAS_TO_SCHOOL.get(n) ?? s.trim();
}
const schoolFamily = (s: string) => (/^IIT /.test(s) ? "IIT" : /^NIT /.test(s) ? "NIT" : /^IIIT/.test(s) ? "IIIT" : /^IIM /.test(s) ? "IIM" : /^BITS/.test(s) ? "BITS" : null);
const FAMILY_LABEL: Record<string, string> = { IIT: "Fellow IITian", NIT: "Fellow NITian", IIIT: "Fellow IIIT alum", IIM: "Fellow IIM alum", BITS: "Fellow BITSian" };

const COMPANY_SYNONYMS: Record<string, string> = { facebook: "meta", "j p morgan": "jpmorgan", "tata consultancy services": "tcs", aws: "amazon" };
const canonCompany = (s: string) => {
  // A trailing "India" is the local arm of the same employer: "Google India" = "Google".
  const n = norm(s).replace(/\b(pvt|private|ltd|limited|inc|technologies|labs)\b/g, "").trim().replace(/\s+india$/, "").replace(/\s+/g, " ");
  return COMPANY_SYNONYMS[n] ?? n;
};

// Interests/skills that imply affinity with a sector.
const AFFINITY: Record<string, string[]> = {
  Fintech: ["Fintech", "Payments", "Investing", "Wealth tech", "Banking", "Neobank", "Lending"],
  Investing: ["Investing", "Wealth tech", "Fintech"],
  "Open source": ["Open source", "Dev tools"],
  Climate: ["Climate", "EV", "Earth observation"],
  Astronomy: ["Space tech"],
  Fitness: ["Fitness", "Health", "Health tech", "Wearables"],
  Running: ["Fitness", "Health", "Wearables"],
  Cricket: ["Consumer", "Social"],
  Startups: [],
  "AI research": ["AI", "LLMs"],
  "Competitive programming": ["Dev tools", "Edtech"],
  Teaching: ["Edtech", "Upskilling"],
  Writing: ["Media", "Audio"],
  Podcasts: ["Audio", "Media"],
  Gaming: ["Consumer"],
};
const SKILL_TO_SECTOR: Record<string, string[]> = {
  "Machine Learning": ["AI"], "Deep Learning": ["AI"], NLP: ["AI", "Indic languages", "Voice AI"], LLMs: ["AI", "LLMs", "AI agents"],
  "Generative AI": ["AI", "LLMs"], RAG: ["AI", "AI agents"], PyTorch: ["AI"], "Computer Vision": ["AI", "Earth observation"],
  GraphQL: ["Dev tools", "GraphQL"], Kubernetes: ["Dev tools", "Cloud"], Robotics: ["Hardware", "Deep tech"], Embedded: ["Hardware", "Wearables"],
  "Data Analysis": ["Data"], Spark: ["Data"], Blockchain: ["Fintech"], "UI/UX": ["Consumer"], Figma: ["Consumer"],
};

const ENGINEERING_ROLES = /Engineer|Data Scientist|ML/;

// ───────────── TF-IDF cosine over short docs ─────────────
const STOP = new Set("a an and the of for to in on with at by from is are be as it its this that we our you your i my me or not but".split(" "));
const tokens = (s: string) => norm(s).split(" ").filter((t) => t.length > 1 && !STOP.has(t));

function startupDoc(s: Startup) {
  return [s.oneLiner, s.sectors.join(" "), s.techStack.join(" "), s.whyIdWorkThere].join(" ");
}
const DOCS = new Map<string, string[]>(); // startupId → tokens
const DF = new Map<string, number>();
for (const s of startupById.values()) {
  const t = tokens(startupDoc(s));
  DOCS.set(s.id, t);
  for (const w of new Set(t)) DF.set(w, (DF.get(w) ?? 0) + 1);
}
const N = DOCS.size;
const idf = (w: string) => Math.log(1 + N / (1 + (DF.get(w) ?? 0)));
function vec(ts: string[]) {
  const v = new Map<string, number>();
  for (const t of ts) v.set(t, (v.get(t) ?? 0) + 1);
  for (const [k, c] of v) v.set(k, (1 + Math.log(c)) * idf(k));
  return v;
}
function cosine(a: Map<string, number>, b: Map<string, number>) {
  let dot = 0, na = 0, nb = 0;
  for (const [, x] of a) na += x * x;
  for (const [, y] of b) nb += y * y;
  for (const [k, x] of a) dot += x * (b.get(k) ?? 0);
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
const STARTUP_VECS = new Map([...DOCS].map(([id, t]) => [id, vec(t)]));

const GENERIC = new Set("users user build built india indian platform app apps company companies data million millions team teams business businesses product products scale first new".split(" "));
function semanticTerms(userVec: Map<string, number>, s: Startup) {
  const sv = STARTUP_VECS.get(s.id)!;
  return [...userVec.keys()].filter((k) => sv.has(k) && k.length > 2 && (DF.get(k) ?? 0) <= 3 && !GENERIC.has(k));
}

function userDoc(u: UserProfile) {
  return [u.skills.join(" "), u.interests.join(" "), u.domains.join(" "), u.freeText, u.targetRoles.join(" "), u.resumeText?.slice(0, 4000) ?? ""].join(" ");
}

// ───────────── scoring ─────────────
export function scoreFounder(u: UserProfile, f: Founder, s: Startup, userVec = vec(tokens(userDoc(u)))): Match {
  const reasons: Reason[] = [];

  // Education
  const mySchools = u.education.map((e) => canonicalSchool(e.school));
  const theirSchools = f.education.map((e) => canonicalSchool(e.school));
  const same = theirSchools.find((t) => mySchools.some((m) => norm(m) === norm(t)));
  if (same) {
    reasons.push({ kind: "school", label: same, text: `You both studied at ${same}.`, userFact: `Studied at ${same}`, theirFact: `${f.name} studied at ${same}`, points: W.school });
  } else {
    for (const t of theirSchools) {
      const fam = schoolFamily(t);
      const mine = fam && mySchools.find((m) => schoolFamily(m) === fam);
      if (fam && mine) {
        reasons.push({ kind: "school-family", label: FAMILY_LABEL[fam], text: `${FAMILY_LABEL[fam]}: you're from ${mine}, ${f.name.split(" ")[0]} is from ${t}.`, userFact: `Studied at ${mine}`, theirFact: `${f.name} studied at ${t}`, points: Math.round(W.school * 0.35) });
        break;
      }
    }
  }

  // Companies: shared past employer, or the user has worked at this startup.
  const myCos = u.companies.map((c) => ({ ...c, k: canonCompany(c.name) }));
  const sharedCo = f.pastCompanies.find((pc) => myCos.some((m) => m.k === canonCompany(pc.name)));
  if (sharedCo) {
    const mine = myCos.find((m) => m.k === canonCompany(sharedCo.name))!;
    reasons.push({ kind: "company", label: `Ex-${sharedCo.name}`, text: `You both worked at ${sharedCo.name}.`, userFact: `${mine.role ? mine.role + " at " : "Worked at "}${mine.name}`, theirFact: `${f.name} worked at ${sharedCo.name}${sharedCo.role ? " (" + sharedCo.role + ")" : ""}`, points: W.company });
  }
  const atStartup = myCos.find((m) => m.k === canonCompany(s.name));
  if (atStartup) {
    reasons.push({ kind: "worked-at-startup", label: `You've worked at ${s.name}`, text: `You've already worked at ${s.name}${atStartup.role ? " as " + atStartup.role : ""}.`, userFact: `${atStartup.role || "Worked"} at ${s.name}`, theirFact: `${f.name} co-founded ${s.name}`, points: Math.round(W.company * 0.8) });
  }

  // Domain fit: picked domains (strong) + domains implied by skills/interests (weaker).
  const picked = s.sectors.filter((sec) => u.domains.includes(sec));
  const implied = new Set<string>();
  for (const sk of u.skills) for (const sec of SKILL_TO_SECTOR[sk] ?? []) if (s.sectors.includes(sec)) implied.add(sec);
  for (const it of u.interests) for (const sec of AFFINITY[it] ?? []) if (s.sectors.includes(sec)) implied.add(sec);
  for (const p of picked) implied.delete(p);
  const domainScore = Math.min(1, picked.length * 0.6 + implied.size * 0.25);
  if (picked.length) {
    reasons.push({ kind: "domain", label: picked.slice(0, 2).join(" · "), text: `${s.name} works in ${picked.join(", ")}, a space you picked.`, userFact: `Interested in ${picked.join(", ")}`, theirFact: `${s.name}: ${s.oneLiner}`, points: Math.round(W.domain * domainScore) });
  } else if (implied.size) {
    const via = [...u.skills.filter((sk) => (SKILL_TO_SECTOR[sk] ?? []).some((x) => implied.has(x))), ...u.interests.filter((it) => (AFFINITY[it] ?? []).some((x) => implied.has(x)))].slice(0, 3);
    reasons.push({ kind: "domain", label: [...implied][0], text: `Your background in ${via.join(", ")} fits their ${[...implied].join(", ")} work.`, userFact: `Background in ${via.join(", ")}`, theirFact: `${s.name}: ${s.oneLiner}`, points: Math.round(W.domain * domainScore) });
  }

  // Stack overlap
  const stack = s.techStack.filter((t) => u.skills.some((sk) => norm(sk) === norm(t)));
  if (stack.length) {
    reasons.push({ kind: "stack", label: stack.slice(0, 3).join(", "), text: `${s.name}'s stack includes ${stack.join(", ")}, which you've used.`, userFact: `Skilled in ${stack.join(", ")}`, theirFact: `${s.name} builds with ${s.techStack.join(", ")}`, points: Math.round(W.stack * Math.min(1, stack.length / 2)) });
  }

  // Semantic similarity (TF-IDF cosine). Only surfaced as a reason when notable.
  const sim = cosine(userVec, STARTUP_VECS.get(s.id)!);
  const simPts = Math.round(W.semantic * Math.min(1, sim / 0.18));
  if (simPts >= 5 && semanticTerms(userVec, s).length) {
    const sv = STARTUP_VECS.get(s.id)!;
    // Only distinctive terms (appear in ≤ 3 startup docs) make a believable "overlap" reason.
    const shared = [...userVec.keys()]
      .filter((k) => sv.has(k) && k.length > 2 && (DF.get(k) ?? 0) <= 3 && !GENERIC.has(k))
      .sort((a, b) => idf(b) - idf(a))
      .slice(0, 3);
    reasons.push({ kind: "semantic", label: "Similar work", text: `What you've built overlaps with what they do (${shared.join(", ")}).`, userFact: `Your CV and answers mention ${shared.join(", ")}`, theirFact: `${s.name}: ${s.oneLiner}`, points: simPts });
  }

  // Role fit: engineers → technical co-founders; others → CEO.
  const wantsEng = u.targetRoles.some((r) => ENGINEERING_ROLES.test(r));
  const isTech = /CTO|Chief Technology/i.test(f.role);
  const isCEO = /CEO/i.test(f.role);
  if ((wantsEng && isTech) || (!wantsEng && u.targetRoles.length > 0 && isCEO)) {
    reasons.push({ kind: "role", label: isTech ? "Tech co-founder" : "CEO", text: isTech ? `As ${f.role}, ${f.name.split(" ")[0]} is the right person for an engineering role.` : `As ${f.role}, ${f.name.split(" ")[0]} decides on roles like ${u.targetRoles[0]}.`, userFact: `Looking for ${u.targetRoles.join(", ")}`, theirFact: `${f.name} is ${f.role}`, points: W.role });
  }

  // City
  if (u.cities.includes(s.city)) {
    reasons.push({ kind: "city", label: s.city, text: `Based in ${s.city}, where you want to work.`, userFact: `Wants to work in ${s.city}`, theirFact: `${s.name} is based in ${s.city}`, points: W.city });
  }

  // Interests shared with the founder (rarely known) or with the startup's world.
  const sharedInterest = u.interests.find((i) => f.interests.some((fi) => norm(fi) === norm(i)));
  if (sharedInterest) {
    reasons.push({ kind: "interest", label: sharedInterest, text: `You both list ${sharedInterest} as an interest.`, userFact: `Into ${sharedInterest}`, theirFact: `${f.name} is into ${sharedInterest}`, points: W.interest });
  }

  if (s.careersUrl) {
    reasons.push({ kind: "hiring", label: "Careers page live", text: `${s.name} has a live careers page.`, userFact: "", theirFact: `Careers page: ${s.careersUrl}`, points: W.hiring });
  }

  reasons.sort((a, b) => b.points - a.points);
  const score = Math.min(100, reasons.reduce((n, r) => n + r.points, 0));
  return { founder: f, startup: s, score, reasons };
}

export function rankFounders(u: UserProfile): Match[] {
  const userVec = vec(tokens(userDoc(u)));
  return founders
    .map((f) => scoreFounder(u, f, startupById.get(f.startupId)!, userVec))
    .sort((a, b) => b.score - a.score || b.reasons.length - a.reasons.length || a.founder.name.localeCompare(b.founder.name));
}

/** Reasons worth showing as the "Why you" column (skip weak background signals). */
const HEADLINE_PRIORITY: ReasonKind[] = ["school", "company", "worked-at-startup", "school-family", "interest", "domain", "stack", "semantic", "role"];
export function headlineReasons(m: Match, n = 2) {
  // Personal connections first (they make the email), then fit.
  return m.reasons
    .filter((r) => HEADLINE_PRIORITY.includes(r.kind))
    .sort((a, b) => HEADLINE_PRIORITY.indexOf(a.kind) - HEADLINE_PRIORITY.indexOf(b.kind))
    .slice(0, n);
}
