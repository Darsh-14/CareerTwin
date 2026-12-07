/**
 * Rule-based CV fact extractor.
 * Input: plain text (from pdf.js or pasted). Output: education, companies, skills, interests, name, email.
 * No model needed: section detection + curated dictionaries + a few patterns. The user can edit the result.
 */
import { COMPANIES, IIT_CAMPUSES, IIT_SHORT, INTERESTS, SCHOOL_ALIASES, SKILLS } from "./dictionaries";

export interface ExtractedFacts {
  name?: string;
  email?: string;
  education: { school: string; degree?: string; year?: number }[];
  companies: { name: string; role?: string }[];
  skills: string[];
  interests: string[];
}

type Section = "header" | "education" | "experience" | "projects" | "skills" | "interests" | "achievements" | "other";

const SECTION_HEADERS: [Section, RegExp][] = [
  // \b after the keyword so sentences like "Experienced in Kafka" aren't read as headers.
  ["education", /^(education|academic|academics|qualifications?|scholastic)\b(?!\s+projects?\b)/i],
  ["experience", /^(work\s+experience|experience|professional\s+experience|employment|internships?|work\s+history)\b/i],
  ["projects", /^(projects?|personal\s+projects|academic\s+projects|key\s+projects)\b/i],
  ["skills", /^(technical\s+skills|skills|tech\s+stack|technologies|tools)\b/i],
  ["interests", /^(interests|hobbies|extra[- ]?curricular|activities|personal\s+interests|beyond\s+work)\b/i],
  ["achievements", /^(achievements|awards|honou?rs|positions?\s+of\s+responsibility|leadership|accomplishments|certifications?)\b/i],
];

function splitSections(text: string): Record<Section, string> {
  const out: Record<Section, string[]> = {
    header: [], education: [], experience: [], projects: [], skills: [], interests: [], achievements: [], other: [],
  };
  let current: Section = "header";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const clean = line.replace(/[:|•\-–—_]+$/g, "").trim();
    // "Skills: SQL, Excel" carries content, so it's an inline header (below), not a bare one.
    const hit = clean.length <= 40 && !/:\s*\S/.test(clean) ? SECTION_HEADERS.find(([, re]) => re.test(clean)) : undefined;
    if (hit) {
      current = hit[0];
      continue;
    }
    // Inline header: "Hobbies: badminton, photography" → switch section, keep the rest of the line.
    const inline = line.match(/^([A-Za-z][A-Za-z ]{2,30}):\s*(.+)$/);
    const inlineHit = inline ? SECTION_HEADERS.find(([, re]) => re.test(inline[1].trim())) : undefined;
    if (inline && inlineHit) {
      // A "Tech stack: Go, Kafka" line inside a job/project entry must not swallow the entries after it.
      if (current !== "experience" && current !== "projects") current = inlineHit[0];
      out[inlineHit[0]].push(inline[2]);
      continue;
    }
    out[current].push(line);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join("\n")])) as Record<Section, string>;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function uniq<T>(xs: T[], key: (x: T) => string = (x) => String(x)): T[] {
  const seen = new Set<string>();
  return xs.filter((x) => {
    const k = key(x).toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const DEGREE_RE =
  /\b(B\.?\s?Tech|M\.?\s?Tech|B\.?\s?E\b\.?|M\.?\s?E\b\.?|Dual\s+Degree|Integrated\s+M\.?\s?Tech|MBA|PGDM|B\.?\s?Sc|M\.?\s?Sc|Ph\.?\s?D|BBA|B\.?\s?Com|MBBS|B\.?\s?Des|M\.?\s?Des|BCA|MCA|B\.?\s?A\b|M\.?\s?A\b|B\.?\s?S\b|M\.?\s?S\b|Bachelor[’']?s?(?:\s+of\s+\w+)?|Master[’']?s?(?:\s+of\s+\w+)?)/i;
const FIELD_RE =
  /(Computer Science(?: and Engineering)?|Electrical(?: Engineering)?|Electronics(?: and Communication)?(?: Engineering)?|Mechanical(?: Engineering)?|Civil(?: Engineering)?|Chemical(?: Engineering)?|Mathematics(?: and Computing)?|Economics|Physics|Data Science|Information Technology|Artificial Intelligence|Aerospace(?: Engineering)?|Biotechnology|Industrial Engineering|Metallurgical(?: Engineering)?|Finance|Design)/i;

/** Find schools in a block of text; returns canonical names with the index where each was found. */
function findSchools(text: string): { school: string; at: number }[] {
  const found: { school: string; at: number }[] = [];
  const campuses = IIT_CAMPUSES.join("|");
  const patterns: [RegExp, (m: RegExpExecArray) => string | null][] = [
    [new RegExp(`Indian Institute of Technology[\\s,(\\-]*(${campuses})\\b`, "gi"), (m) => iitName(m[1])],
    [new RegExp(`\\bIIT[\\s,(\\-]*(${campuses})\\b`, "gi"), (m) => iitName(m[1])],
    [/\bIIT[\s-]?(KGP|B|D|M|K|R|G|H)\b/g, (m) => {
      const k = ("iit" + m[1]).toLowerCase();
      return IIT_SHORT[k] ? `IIT ${IIT_SHORT[k]}` : null;
    }],
    [/National Institute of Technology[\s,(-]*([A-Z][a-z]+)/g, (m) => `NIT ${m[1]}`],
    [/\bNIT[\s,-]+([A-Z][a-z]+)/g, (m) => `NIT ${m[1]}`],
    [/Indian Institute of Management[\s,(-]*([A-Z][a-z]+)/g, (m) => `IIM ${m[1]}`],
    [/\bIIM[\s,-]+([A-Z][a-z]+)/g, (m) => `IIM ${m[1]}`],
  ];
  for (const [re, toName] of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const name = toName(m);
      if (name) found.push({ school: name, at: m.index });
    }
  }
  const lower = text.toLowerCase();
  for (const [canonical, aliases] of Object.entries(SCHOOL_ALIASES)) {
    for (const a of aliases) {
      const re = new RegExp(`(^|[^a-z])${esc(a)}([^a-z]|$)`, "g");
      const m = re.exec(lower);
      if (m) {
        found.push({ school: canonical, at: m.index });
        break;
      }
    }
  }
  // Generic "X University / Institute / College" lines in the education section.
  for (const m of text.matchAll(/([A-Z][A-Za-z.&' ]{2,60}?(?:University|Institute of [A-Z][A-Za-z ]+|College(?: of [A-Z][A-Za-z ]+)?))/g)) {
    const name = m[1].trim();
    if (!found.some((f) => Math.abs(f.at - (m.index ?? 0)) < 60)) found.push({ school: name, at: m.index ?? 0 });
  }
  return found.sort((a, b) => a.at - b.at);
}

/** "GOA" → "IIT Goa"; BHU/Varanasi and ISM/Dhanbad get their official names. */
function iitName(campus: string) {
  const c = campus.toLowerCase();
  if (c === "bhu" || c === "varanasi") return "IIT (BHU) Varanasi";
  if (c === "ism" || c === "dhanbad") return "IIT (ISM) Dhanbad";
  return `IIT ${c[0].toUpperCase()}${c.slice(1)}`;
}

function extractEducation(eduText: string, fullText: string) {
  const text = eduText || fullText;
  const schools = uniq(findSchools(text), (s) => s.school);
  return schools.slice(0, 4).map(({ school, at }) => {
    // Look on the school's own line first, then the following line (the two common CV layouts).
    const lineStart = text.lastIndexOf("\n", at) + 1;
    const lineEnd = text.indexOf("\n", at);
    const ownLine = text.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
    const nextLine = lineEnd === -1 ? "" : (text.slice(lineEnd + 1).split("\n")[0] ?? "");
    const pick = <T,>(f: (l: string) => T | undefined): T | undefined => f(ownLine) ?? f(nextLine);
    const deg = pick((l) => l.match(DEGREE_RE)?.[0]);
    const field = pick((l) => l.match(FIELD_RE)?.[0]);
    const years =
      pick((l) => {
        const ys = [...l.matchAll(/\b(19[89]\d|20[0-3]\d)\b/g)].map((m) => Number(m[1]));
        return ys.length ? ys : undefined;
      }) ?? [];
    return {
      school,
      degree: deg ? [deg.replace(/\s+/g, " "), field].filter(Boolean).join(", ") : field,
      year: years.length ? Math.max(...years) : undefined,
    };
  });
}

const ROLE_WORDS =
  "(?:(?:Associate|Senior|Junior|Lead|Staff|Principal|Summer)\\s+)?(?:Software|Backend|Frontend|Full[- ]?Stack|ML|AI|Data|Product|Research|Business|Growth|Marketing|Design|Summer|SDE|Engineering|Analyst|Associate)?\\s*(?:Engineer(?:ing)?|Developer|Intern(?:ship)?|Analyst|Associate|Manager|Scientist|Designer|Consultant|Researcher|SDE[- ]?\\d?|Fellow|Founder|Co-?founder|Lead)(?:\\s+Intern)?";

function extractCompanies(expText: string, fullText: string) {
  const text = expText || fullText;
  const out: { name: string; role?: string; at: number }[] = [];
  // A company named inside a bullet ("- Deployed on AWS", "- Integrated Razorpay checkout") is usually a tool or
  // client, not an employer: only count it there when the bullet starts with it.
  const BULLET = /^\s*[-•*▪●◦–·]/;
  const okAt = (i: number) => {
    const before = text.slice(text.lastIndexOf("\n", i - 1) + 1, i);
    return !BULLET.test(before) || /^\s*[-•*▪●◦–·]\s*$/.test(before);
  };
  for (const c of COMPANIES) {
    // Short names (e.g. "Ola", "TCS") must match case-sensitively to avoid false hits inside words.
    // "Google Summer of Code" is a programme, not an employer.
    const re = c.length <= 4 ? new RegExp(`\\b${esc(c)}\\b`, "g") : new RegExp(`(^|[^A-Za-z])${esc(c)}(?![A-Za-z])(?!\\s+Summer\\s+of\\s+Code)`, "gi");
    for (const m of text.matchAll(re)) {
      const at = (m.index ?? 0) + (c.length <= 4 ? 0 : m[1].length);
      if (okAt(at)) {
        out.push({ name: c, at });
        break;
      }
    }
  }
  // "Role at Company" / "Role @ Company" lines in the experience section.
  if (expText) {
    // Same line only ([ \t], never \n), then trim trailing date/location words: "Razorpay May 2024" → "Razorpay".
    const re = new RegExp(`(${ROLE_WORDS})[ \\t]+(?:at|@)[ \\t]+([A-Z][\\w&.\\-]*(?:[ \\t]+[A-Z][\\w&.\\-]*){0,3})`, "g");
    const STOP = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|January|February|March|April|June|July|August|September|October|November|December|Present|Remote|Summer|Winter)\b/;
    for (const m of expText.matchAll(re)) {
      const words = m[2].trim().split(/[ \t]+/);
      const cut = words.findIndex((w, i) => i > 0 && STOP.test(w));
      let name = (cut === -1 ? words : words.slice(0, cut)).join(" ");
      // Longest whole-word prefix, so "Microsoft Research" doesn't snap to "Microsoft" (or "Hiker" to "Hike").
      const known = COMPANIES.filter((c) => new RegExp(`^${esc(c)}(?![A-Za-z0-9])`, "i").test(name)).sort((a, b) => b.length - a.length)[0];
      if (known) name = known; // snap to the canonical spelling
      // Position of the company (group 2 ends the match), so it lines up with the dictionary hit for the same
      // name and "Microsoft" vs "Microsoft Research" collapse to the more specific one.
      out.push({ name, role: m[1].trim(), at: (m.index ?? 0) + m[0].length - m[2].length });
    }
  }
  // Attach a role found on the same line as a dictionary company.
  const lines = text.split("\n");
  for (const c of out) {
    if (c.role) continue;
    const line = lines.find((l) => l.toLowerCase().includes(c.name.toLowerCase())) ?? "";
    // Whole words only: "internal tools" is not an "Intern" role.
    const r = line.match(new RegExp(`\\b(?:${ROLE_WORDS})\\b`, "i"))?.[0]?.trim();
    if (r && r.length > 3) c.role = r;
  }
  // Prefer the more specific name when one contains another (e.g. "Microsoft Research" over "Microsoft").
  // One entry per company; keep the most specific role seen for it.
  const byName = new Map<string, { name: string; role?: string; at: number }>();
  for (const c of out.sort((a, b) => a.at - b.at)) {
    const k = c.name.toLowerCase();
    const prev = byName.get(k);
    if (!prev) byName.set(k, c);
    else if (c.role && (!prev.role || c.role.length > prev.role.length)) byName.set(k, { ...prev, role: c.role });
  }
  const deduped = [...byName.values()].filter(
    (c, _, all) => !all.some((o) => o !== c && o.name.length > c.name.length && o.name.toLowerCase().includes(c.name.toLowerCase()) && Math.abs(o.at - c.at) < 5),
  );
  return deduped.slice(0, 8).map(({ name, role }) => ({ name, role }));
}

export function matchVocab(text: string, vocab: Record<string, string>): string[] {
  const out: string[] = [];
  for (const [canonical, src] of Object.entries(vocab)) {
    // "m": a "$" in a pattern (e.g. "Go" or "C" ending a list line) means end of line, not end of the whole CV.
    if (new RegExp(`(?:^|[^a-z0-9+#])(?:${src})`, "im").test(text)) out.push(canonical);
  }
  return out;
}

export function extractFacts(text: string): ExtractedFacts {
  const t = text.replace(/ /g, " ");
  const sec = splitSections(t);
  // Drop a sentence-ending dot: "Mail me at a@b.com." → "a@b.com".
  const email = t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0].replace(/\.+$/, "");
  const firstLines = sec.header.split("\n").slice(0, 4);
  const name = firstLines.find((l) => /^[A-Za-z][A-Za-z.'\- ]{2,40}$/.test(l.trim()) && !/^curriculum\s+vitae$/i.test(l.trim()) && l.trim().split(/\s+/).length >= 2 && l.trim().split(/\s+/).length <= 4)?.trim();

  // trim(): joining three empty sections gives "\n\n", which is truthy and would block the whole-text fallback.
  const skillText = [sec.skills, sec.projects, sec.experience].join("\n").trim() || t;
  const interestText = [sec.interests, sec.achievements].join("\n") || "";

  return {
    name: name ? name.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase()) : undefined,
    email,
    education: extractEducation(sec.education, t),
    // Everything but the education section (a string replace of the joined section missed whenever the CV had
    // blank lines, indentation or CRLFs inside it, leaving school names to be read as employers).
    companies: extractCompanies(sec.experience, (Object.keys(sec) as Section[]).filter((k) => k !== "education").map((k) => sec[k]).join("\n")),
    skills: matchVocab(skillText, SKILLS),
    interests: matchVocab(interestText, INTERESTS),
  };
}

/** Interests and skills mentioned in free-text answers ("what do you spend real time on?"). */
export function extractFromAnswer(text: string) {
  return { interests: matchVocab(text, INTERESTS), skills: matchVocab(text, SKILLS) };
}
