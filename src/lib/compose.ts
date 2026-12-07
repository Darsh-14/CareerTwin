/**
 * Grounded email composer.
 *
 * Every sentence is built from a Reason (user fact + founder fact) or from the user's own profile.
 * No free-form generation, so nothing can be invented. A checker (checkClaims) flags any school or
 * company the user later types into the email that neither side's record supports.
 */
import { COMPANIES, SCHOOL_ALIASES } from "./dictionaries";
import { canonicalSchool, type Match, type Reason } from "./match";
import type { UserProfile } from "./types";

export interface GroundedLine {
  text: string;
  /** Facts this line rests on (shown in the grounding panel). */
  facts: { side: "you" | "them" | "startup"; text: string }[];
}

export interface Composed {
  subject: string;
  body: string;
  lines: GroundedLine[];
  factsUsed: string[];
}

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
// Acronyms ("SDE", "ML/AI") are read letter by letter, so "an SDE", "an ML/AI".
const article = (w: string) => {
  const first = w.trim().split(/[\s/-]/)[0] ?? "";
  if (/^[A-Z]{2,}$/.test(first)) return /^[AEFHILMNORSX]/.test(first) ? "an" : "a";
  return /^[AEIOU]/i.test(w) ? "an" : "a";
};

/** "Backend Developer Intern at Hasura" → "I was a Backend Developer Intern at Hasura"; "Studied at X" → "I studied at X". */
function asFirstPerson(fact: string) {
  if (/^Studied at /.test(fact)) return fact.replace(/^Studied at /, "I studied at ");
  if (/^Worked at /.test(fact)) return fact.replace(/^Worked at /, "I worked at ");
  if (/^Worked /.test(fact)) return fact.replace(/^Worked /, "I worked ");
  return `I was ${article(fact)} ${fact}`;
}

const VERB_START = /^(Builds|Building|Automates|Lets|Helps|Makes|Runs|Connects|Provides|Offers)\b/;
/** Turns a startup one-liner into a phrase that reads naturally after "I'm excited about …". */
export function describe(name: string, oneLiner: string) {
  const firstSentence = oneLiner.split(/(?<=\.)\s|:\s/)[0].replace(/\.$/, "");
  if (VERB_START.test(firstSentence)) return `how ${name} ${lowerCommon(firstSentence).replace(/^building/, "is building")}`;
  if (/^(India's|One of|The )/.test(firstSentence)) return `${name}, ${firstSentence.replace(/^The /, "the ")}`;
  const possessive = name.endsWith("s") ? `${name}'` : `${name}'s`;
  return `${possessive} ${lowerCommon(firstSentence.replace(/^(An?|The)\s+/, ""))}`;
}

/** Lowercase the first letter only for ordinary words: keep acronyms (AI, B2B) and proper nouns (Indian). */
function lowerCommon(s: string) {
  const w = s.split(/[\s-]/)[0];
  if (/^[A-Z0-9]{2,}/.test(w) || /^[A-Z][a-z]*[A-Z]/.test(w) || /^(Indian|India|Ola|UPI)$/.test(w)) return s;
  return lowerFirst(s);
}
const PERSONAL_ORDER: Reason["kind"][] = ["school", "company", "worked-at-startup", "school-family", "interest"];

function roleAsk(u: UserProfile) {
  const r = u.targetRoles[0];
  if (!r) return "roles on your team";
  if (r === "Founder's Office") return "a Founder's Office role";
  return `${/^[AEIOU]/i.test(r) ? "an" : "a"} ${r.replace(" / ", "/")} role`;
}

function latestCompany(u: UserProfile) {
  return u.companies[0];
}

/** Hook line: the strongest personal connection, phrased in a few interchangeable ways. */
function hook(u: UserProfile, m: Match, r: Reason, variant: number): GroundedLine {
  const f = first(m.founder.name);
  const s = m.startup.name;
  const facts: GroundedLine["facts"] = [
    { side: "you", text: r.userFact },
    { side: "them", text: r.theirFact },
  ];
  const myEdu = u.education.find((e) => canonicalSchool(e.school) === r.label);
  const eduDetail = myEdu ? [myEdu.degree?.split(",")[0], myEdu.year ? `'${String(myEdu.year).slice(2)}` : ""].filter(Boolean).join(" ") : "";
  const opts: Record<string, string[]> = {
    school: [
      `Fellow ${r.label} alum here${eduDetail ? ` (${eduDetail})` : ""}, and I'd love to help build ${s}.`,
      `We share ${r.label}${eduDetail ? ` (I'm ${eduDetail})` : ""}, so I hope you'll forgive a cold email from a fellow alum.`,
      `I'm writing as a fellow ${r.label} grad${eduDetail ? ` (${eduDetail})` : ""} who'd love to build at ${s}.`,
    ],
    company: [
      // asFirstPerson() starts with the pronoun "I", which stays capitalised mid-sentence; "an Amazon", not "a Amazon".
      `We share ${article(r.label.replace(/^Ex-/, ""))} ${r.label.replace(/^Ex-/, "")} connection: ${asFirstPerson(r.userFact)}, and I saw you were there too.`,
      `I noticed we both spent time at ${r.label.replace(/^Ex-/, "")}. ${asFirstPerson(r.userFact)}.`,
    ],
    "worked-at-startup": [
      `${asFirstPerson(r.userFact)}, so I know ${s} from the inside and would love to come back full time.`,
      `${asFirstPerson(r.userFact)}, and it's the reason I'm writing to you directly.`,
    ],
    "school-family": [
      `${r.label} here: ${asFirstPerson(r.userFact)}, and saw you studied at ${r.theirFact.replace(/^.* studied at /, "")}.`,
      `${r.label} reaching out (${r.userFact.replace("Studied at ", "")}).`,
    ],
    interest: [`I noticed we share an interest in ${r.label}.`],
  };
  const list = opts[r.kind] ?? [`I'm reaching out about ${s}.`];
  void f;
  return { text: list[variant % list.length], facts };
}

/** "Why you/why this startup" line from domain/stack/semantic reasons; true by construction. */
function whyLine(u: UserProfile, m: Match, variant: number): GroundedLine | null {
  const s = m.startup;
  const domain = m.reasons.find((r) => r.kind === "domain");
  const stack = m.reasons.find((r) => r.kind === "stack");
  const facts: GroundedLine["facts"] = [{ side: "startup", text: `${s.name}: ${s.oneLiner}` }];
  if (domain) facts.push({ side: "you", text: domain.userFact });
  if (stack) facts.push({ side: "you", text: stack.userFact });
  const focus = domain ? domain.userFact.replace(/^Interested in |^Background in /, "") : "";
  const pick = [
    `I'm excited about ${describe(s.name, s.oneLiner)}. It's exactly the kind of problem I want to work on${focus ? `, given my focus on ${focus}` : ""}.`,
    `What draws me is ${describe(s.name, s.oneLiner)}${focus ? `, which sits right in my focus area (${focus})` : ""}.`,
  ];
  let text = pick[variant % pick.length];
  if (stack) text += ` I've worked with ${stack.label}, which I saw is part of your stack.`;
  return { text, facts };
}

/** One line of proof from the user's own record (latest role + top skills). */
function proofLine(u: UserProfile, m: Match, hookKind?: Reason["kind"]): GroundedLine | null {
  const c = latestCompany(u);
  const stackOverlap = m.reasons.find((r) => r.kind === "stack");
  // Exact names: a substring test dropped "Java" when the stack line said "JavaScript", "C" for "C++", "SQL" for "MySQL".
  const mentioned = stackOverlap ? stackOverlap.label.split(", ") : [];
  const skills = u.skills.filter((sk) => !mentioned.includes(sk)).slice(0, 3);
  // Only skip the role line when the hook already talked about a company (not whenever any company reason exists:
  // with a school hook that hid the shared employer entirely).
  const hookIsCompany = hookKind === "company" || hookKind === "worked-at-startup";
  if (c && !hookIsCompany) {
    return {
      text: `Most recently I was ${c.role ? `${/^[AEIOU]/i.test(c.role) ? "an" : "a"} ${c.role}` : "working"} at ${c.name}${skills.length ? `, working mostly in ${skills.join(", ")}` : ""}.`,
      facts: [{ side: "you", text: `${c.role || "Worked"} at ${c.name}` }, ...(skills.length ? [{ side: "you" as const, text: `Skills: ${skills.join(", ")}` }] : [])],
    };
  }
  if (skills.length) {
    return { text: `I work mostly in ${skills.join(", ")}.`, facts: [{ side: "you", text: `Skills: ${skills.join(", ")}` }] };
  }
  return null;
}

export function compose(u: UserProfile, m: Match, variant = 0): Composed {
  const f = first(m.founder.name);
  const lines: GroundedLine[] = [];
  const personal = m.reasons
    .filter((r) => PERSONAL_ORDER.includes(r.kind))
    .sort((a, b) => PERSONAL_ORDER.indexOf(a.kind) - PERSONAL_ORDER.indexOf(b.kind));
  const top = personal[0];

  if (top) lines.push(hook(u, m, top, variant));
  const why = whyLine(u, m, variant);
  if (why) lines.push(why);
  const proof = proofLine(u, m, top?.kind);
  if (proof) lines.push(proof);
  lines.push({
    text: `Would you be open to a 15-minute chat about ${roleAsk(u)} at ${m.startup.name}? Happy to send my CV.`,
    facts: [{ side: "you", text: `Looking for ${u.targetRoles.join(", ") || "a role"}` }],
  });

  const hookLabel = top ? (top.kind === "school" ? `Fellow ${top.label} alum` : top.kind === "worked-at-startup" ? `Ex-${m.startup.name}${/\bintern/i.test(top.userFact) ? " intern" : ""}` : top.label) : null;
  const role = u.targetRoles[0] ?? "Engineer";
  const subjects = [
    `${hookLabel ? hookLabel + " | " : ""}${role} interested in ${m.startup.name}`,
    `${hookLabel ? hookLabel + ", " : ""}${role} role at ${m.startup.name}?`,
  ];

  const body = [`Hi ${f},`, "", ...lines.map((l) => l.text), "", "Thanks,", u.name || "—"].join("\n");
  const factsUsed = Array.from(new Set(lines.flatMap((l) => l.facts.map((x) => `${x.side === "you" ? "You" : x.side === "them" ? "Them" : "Startup"}: ${x.text}`))));
  return { subject: subjects[variant % subjects.length], body, lines, factsUsed };
}

export function followUp(u: UserProfile, founderName: string, startupName: string, n: number) {
  const f = first(founderName);
  const sign = u.name || "—"; // same fallback as compose(): never end on an empty line
  const bodies = [
    `Hi ${f},\n\nBumping this in case it got buried. I'd still love 15 minutes to hear about the team at ${startupName}.\n\nThanks,\n${sign}`,
    `Hi ${f},\n\nFollowing up once more. If now isn't a good time, is there someone on the ${startupName} team you'd suggest I speak with?\n\nThanks,\n${sign}`,
    `Hi ${f},\n\nLast note from me, I promise. If ${startupName} is hiring later, I'd love to be considered. Wishing you and the team the best.\n\n${sign}`,
  ];
  return bodies[Math.min(n, bodies.length - 1)];
}

/**
 * Claim check: find schools/companies mentioned in the email that neither the user's nor the founder's
 * record supports (e.g. typed in while editing). Returns the unsupported mentions.
 */
export function checkClaims(body: string, u: UserProfile, m: Match): string[] {
  const supported = new Set(
    [
      ...u.education.map((e) => canonicalSchool(e.school)),
      ...u.companies.map((c) => c.name),
      ...m.founder.education.map((e) => canonicalSchool(e.school)),
      ...m.founder.pastCompanies.map((c) => c.name),
      m.startup.name,
      ...m.founder.highlights,
    ].map((x) => x.toLowerCase()),
  );
  const supportedText = [...supported].join(" | ");
  // Whole-word test that also works for names ending in punctuation, e.g. "UIDAI (Aadhaar)" (a plain \b fails there).
  const word = (s: string, flags = "") => new RegExp(`(?<![A-Za-z0-9])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, flags);
  const mentioned = new Set<string>();
  for (const c of COMPANIES) {
    const re = c.length <= 4 ? word(c) : word(c, "i");
    if (re.test(body)) mentioned.add(c);
  }
  for (const m2 of body.matchAll(/\bIIT[\s-]+([A-Z][a-z]+)/g)) mentioned.add(`IIT ${m2[1]}`);
  for (const [canon, aliases] of Object.entries(SCHOOL_ALIASES)) {
    if ([canon, ...aliases].some((a) => new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(body))) mentioned.add(canon);
  }
  // Part of a supported name counts ("Google" in "Google India"), but only as whole words: "Ola" is not in "Solarify".
  return [...mentioned].filter((x) => !supported.has(x.toLowerCase()) && !word(x.toLowerCase()).test(supportedText));
}
