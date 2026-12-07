/**
 * Founder email finder + verifier (free tools only, no API keys).
 *
 * For each startup:
 *   1. Mail domain + provider: MX records via public DNS (Google Workspace / Microsoft 365 / Zoho / …).
 *   2. Public evidence: fetch the company's own contact/about/team/press/privacy/terms pages (robots.txt
 *      permitting) and collect published addresses at the mail domain. Indian privacy policies often name a
 *      grievance officer with a personal address, which reveals the company's pattern.
 *        - a founder's own address published → "verified" (95)
 *        - another person-style address (first.last@, f.last@) → company pattern → "likely" (70)
 *   3. SMTP RCPT probe (no email is sent: EHLO → MAIL FROM:<> → RCPT TO → QUIT), only when outbound port 25
 *      is reachable. First a random address tests for catch-all; then each candidate.
 *        - 250 on a non-catch-all domain → "verified" (90); catch-all → "catch-all" (45)
 *   4. Otherwise: best prior pattern → "guess" (30). No MX → "invalid" (0).
 *
 * Output: data/emails.json (pattern + masked address + evidence; never full addresses) and
 *         data/email-report.json (summary for the /data page).
 * Deliberately NOT used: LinkedIn/GitHub email harvesting (against their terms), paid finder APIs.
 *
 * Usage: npx tsx scripts/verify-emails.ts [--smtp]
 */
import net from "node:net";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Founder, FounderEmail, Startup } from "../src/lib/types";
import { PATTERN_PRIOR, PATTERNS, ROLE_LOCALS, buildAddress, inferPattern, localPart, mask, type EmailPattern } from "../src/lib/email";
import { TODAY, dns, fetchRobots, get, robotsAllows, sleep } from "./lib/web";

const DATA = path.join(__dirname, "..", "data");
const startups: Startup[] = JSON.parse(readFileSync(path.join(DATA, "startups.json"), "utf8"));
const founders: Founder[] = JSON.parse(readFileSync(path.join(DATA, "founders.json"), "utf8"));
const WANT_SMTP = process.argv.includes("--smtp");

const PAGES = ["/", "/contact", "/contact-us", "/about", "/about-us", "/team", "/press", "/media", "/newsroom", "/privacy", "/privacy-policy", "/terms", "/terms-of-service", "/terms-and-conditions", "/grievance-redressal", "/legal"];

function provider(mx: string[]) {
  const m = mx.join(" ");
  if (/google\.com|googlemail/.test(m)) return "Google Workspace";
  if (/outlook\.com|protection\.outlook/.test(m)) return "Microsoft 365";
  if (/zoho/.test(m)) return "Zoho Mail";
  if (/mimecast/.test(m)) return "Mimecast";
  if (/pphosted|proofpoint/.test(m)) return "Proofpoint";
  if (/amazonaws|awsapps/.test(m)) return "Amazon WorkMail/SES";
  return mx.length ? "Other" : "None";
}

async function mxFor(domain: string) {
  try {
    return (await dns.resolveMx(domain)).sort((a, b) => a.priority - b.priority).map((m) => m.exchange.toLowerCase());
  } catch {
    return [];
  }
}

/** Collect published email addresses from a company's own pages, respecting robots.txt. */
async function publishedEmails(website: string) {
  const origin = new URL(website).origin;
  const robots = await fetchRobots(origin);
  const found = new Map<string, string>(); // address → page url
  const context = new Map<string, string>(); // address → nearby visible text (to find the person's name)
  let pagesFetched = 0;
  for (const p of PAGES) {
    if (!robotsAllows(robots, p)) continue;
    const r = await get(origin + p, 8000);
    await sleep(200);
    if (!r?.ok) continue;
    pagesFetched++;
    const text = r.text.replace(/&#64;|&commat;|\[at\]|\(at\)/gi, "@").replace(/%40/g, "@");
    for (const m of text.matchAll(/\b([a-z0-9][a-z0-9._%+-]{0,40})@([a-z0-9-]+(?:\.[a-z0-9-]+)+)\b/gi)) {
      const addr = `${m[1]}@${m[2]}`.toLowerCase();
      if (/\.(png|jpe?g|gif|svg|webp|css|js)$/.test(addr) || /example\.|sentry|wixpress|domain\.com|email\.com|yourcompany/.test(addr)) continue;
      if (!found.has(addr)) found.set(addr, r.url);
      if (!context.has(addr)) {
        const at = m.index ?? 0;
        const near = text.slice(Math.max(0, at - 400), at + 200).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
        context.set(addr, near);
      }
    }
  }
  return { found, context, pagesFetched };
}

// ───────────── SMTP probe (only where port 25 is open) ─────────────
async function port25Open(host: string) {
  return new Promise<boolean>((res) => {
    const s = net.connect({ host, port: 25, timeout: 6000 });
    s.once("data", () => (s.end(), res(true)));
    s.once("timeout", () => (s.destroy(), res(false)));
    s.once("error", () => res(false));
  });
}

async function smtpProbe(mxHost: string, rcpts: string[]): Promise<Map<string, number>> {
  const codes = new Map<string, number>();
  return new Promise((resolve) => {
    const s = net.connect({ host: mxHost, port: 25, timeout: 15000 });
    const queue = ["EHLO probe.careertwin.dev", "MAIL FROM:<>", ...rcpts.map((r) => `RCPT TO:<${r}>`), "QUIT"];
    let i = -1;
    let buf = "";
    s.on("data", (d) => {
      buf += d.toString();
      if (!/\r?\n$/.test(buf) || /^\d{3}-/m.test(buf.split(/\r?\n/).filter(Boolean).pop() ?? "")) return; // wait for final line
      const code = Number(buf.trim().split(/\r?\n/).pop()!.slice(0, 3));
      buf = "";
      if (i >= 2 && i < 2 + rcpts.length) codes.set(rcpts[i - 2], code);
      i++;
      if (i < queue.length) s.write(queue[i] + "\r\n");
      else s.end();
    });
    s.once("timeout", () => s.destroy());
    s.once("close", () => resolve(codes));
    s.once("error", () => resolve(codes));
  });
}

// ───────────── main ─────────────
async function processStartup(s: Startup, canProbe: boolean): Promise<{ emails: FounderEmail[]; published: number; personal: number; pages: number; shapes: string[] }> {
  const team = founders.filter((f) => f.startupId === s.id);
  const mx = s.check.mx.length ? s.check.mx : await mxFor(s.domain);
  const domain = s.domain;
  const prov = provider(mx);

  if (!mx.length) {
    return {
      emails: team.map((f) => ({
        founderId: f.id, domain, provider: "None", pattern: null, masked: null, status: "invalid", confidence: 0, smtp: "not-run",
        evidence: [`No MX records for ${domain}: the website domain can't receive email; the company likely uses another mail domain.`],
        alternatives: [], checkedOn: TODAY,
      })),
      published: 0, personal: 0, pages: 0, shapes: [] as string[],
    };
  }

  const { found, context, pagesFetched } = await publishedEmails(s.website);
  const atDomain = [...found.keys()].filter((a) => a.endsWith("@" + domain) || a.endsWith("." + domain));
  const personal = atDomain.filter((a) => !ROLE_LOCALS.has(a.split("@")[0].replace(/[0-9]+$/, "")));
  // Pattern of each published personal address: from its shape (first.last, f.last), or by matching it
  // against a person's name printed next to it on the page ("Grievance Officer: Rahul Sharma, rahul@…").
  const companyPatterns = personal
    .map((a) => {
      const local = a.split("@")[0];
      const byShape = inferPattern(local);
      if (byShape) return byShape;
      const near = context.get(a) ?? "";
      for (const m of near.matchAll(/\b([A-Z][a-z]{1,20})\s+(?:[A-Z]\.?\s+)?([A-Z][a-z]{1,20})\b/g)) {
        const name = `${m[1]} ${m[2]}`;
        const hit = PATTERNS.find((p) => localPart(name, p) === local);
        if (hit) return hit;
      }
      return null;
    })
    .filter((p): p is EmailPattern => !!p);
  const companyPattern = companyPatterns.sort((a, b) => companyPatterns.filter((x) => x === b).length - companyPatterns.filter((x) => x === a).length)[0];

  // Catch-all + candidate probing, once per domain.
  let catchAll: boolean | null = null;
  const probe = new Map<string, number>();
  if (canProbe) {
    const rcpts = [`zz-${Math.random().toString(36).slice(2, 10)}-nope@${domain}`];
    for (const f of team) for (const p of PATTERNS) { const a = buildAddress(f.name, p, domain); if (a) rcpts.push(a); }
    const codes = await smtpProbe(mx[0], rcpts);
    // Catch-all only if the random address got a definite answer: 250 = yes, 5xx = no; 4xx/none = inconclusive.
    const random = codes.get(rcpts[0]);
    if (random === 250) catchAll = true;
    else if (random !== undefined && random >= 500) catchAll = false;
    for (const [k, v] of codes) probe.set(k, v);
  }

  const emails = team.map((f): FounderEmail => {
    const evidence: string[] = [`MX: ${mx[0]} (${prov})`];
    let smtpRejected = false;
    const ranked = [...PATTERNS]
      .filter((p) => localPart(f.name, p))
      .sort((a, b) => (b === companyPattern ? 1 : 0) - (a === companyPattern ? 1 : 0) || PATTERN_PRIOR[b] - PATTERN_PRIOR[a]);

    // (a) The founder's own address is published on the company's site.
    const own = atDomain.find((a) => ranked.some((p) => buildAddress(f.name, p, domain) === a));
    if (own) {
      const pattern = ranked.find((p) => buildAddress(f.name, p, domain) === own)!;
      evidence.push(`Published on the company's own site: ${found.get(own)}`);
      return { founderId: f.id, domain, provider: prov, pattern, masked: mask(own), status: "verified", confidence: 95, smtp: catchAll === null ? "not-run" : catchAll ? "catch-all" : "accepted", evidence, alternatives: [], checkedOn: TODAY };
    }

    // (b) SMTP said yes on a domain that is not catch-all.
    if (catchAll === false) {
      const ok = ranked.find((p) => probe.get(buildAddress(f.name, p, domain)!) === 250);
      if (ok) {
        evidence.push("SMTP RCPT accepted; a random address was rejected, so the domain is not catch-all");
        return { founderId: f.id, domain, provider: prov, pattern: ok, masked: mask(buildAddress(f.name, ok, domain)!), status: "verified", confidence: 90, smtp: "accepted", evidence, alternatives: ranked.filter((p) => p !== ok).slice(0, 3), checkedOn: TODAY };
      }
      if (ranked.every((p) => (probe.get(buildAddress(f.name, p, domain)!) ?? 0) >= 500)) {
        smtpRejected = true;
        evidence.push("SMTP rejected every candidate pattern");
      }
    }

    const best = ranked[0];
    const addr = buildAddress(f.name, best, domain)!;
    if (companyPattern && best === companyPattern) {
      evidence.push(`Company pattern "${companyPattern}" seen in ${companyPatterns.length} published address(es) on ${domain}`);
      return { founderId: f.id, domain, provider: prov, pattern: best, masked: mask(addr), status: catchAll ? "catch-all" : "likely", confidence: catchAll ? 45 : companyPatterns.filter((p) => p === companyPattern).length >= 2 ? 70 : 55, smtp: catchAll ? "catch-all" : smtpRejected ? "rejected" : "not-run", evidence, alternatives: ranked.slice(1, 4), checkedOn: TODAY };
    }
    if (catchAll) {
      evidence.push("Domain accepts any address (catch-all), so SMTP can't confirm it; most common founder pattern used");
      return { founderId: f.id, domain, provider: prov, pattern: best, masked: mask(addr), status: "catch-all", confidence: 45, smtp: "catch-all", evidence, alternatives: ranked.slice(1, 4), checkedOn: TODAY };
    }
    evidence.push(canProbe ? "No public evidence and SMTP was inconclusive" : "No public evidence. SMTP probe not run (outbound port 25 blocked on this network)");
    return { founderId: f.id, domain, provider: prov, pattern: best, masked: mask(addr), status: "guess", confidence: 30, smtp: smtpRejected ? "rejected" : "not-run", evidence, alternatives: ranked.slice(1, 4), checkedOn: TODAY };
  });

  // Shape of each person-style local part (e.g. "rahul.s" → "word.word"), for the report; no addresses.
  const shapes = personal.map((a) => a.split("@")[0].replace(/[a-z]+/g, "word").replace(/[0-9]+/g, "9"));
  return { emails, published: atDomain.length, personal: personal.length, pages: pagesFetched, shapes };
}

async function main() {
  let canProbe = false;
  if (WANT_SMTP) {
    canProbe = await port25Open("aspmx.l.google.com");
    console.log(canProbe ? "Port 25 reachable: SMTP probing ON" : "Port 25 blocked here: SMTP probing OFF (run from a VM to enable)");
  }
  const t0 = Date.now();
  const results: Awaited<ReturnType<typeof processStartup>>[] = new Array(startups.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < startups.length) {
        const i = next++;
        results[i] = await processStartup(startups[i], canProbe);
        process.stdout.write(".");
      }
    }),
  );
  process.stdout.write("\n");
  const emails = results.flatMap((r) => r.emails);
  const inferred: Record<string, number> = {};
  for (const e of emails) {
    const ev = e.evidence.find((x) => x.startsWith("Company pattern"));
    if (ev && e.pattern) inferred[e.pattern] = (inferred[e.pattern] ?? 0) + 1;
  }
  writeFileSync(path.join(DATA, "emails.json"), JSON.stringify(emails, null, 2));

  const by = (k: FounderEmail["status"]) => emails.filter((e) => e.status === k).length;
  const providers: Record<string, number> = {};
  for (const s of startups) {
    const p = provider(s.check.mx);
    providers[p] = (providers[p] ?? 0) + 1;
  }
  const report = {
    generatedOn: TODAY,
    founders: emails.length,
    startups: startups.length,
    smtpProbe: canProbe ? "on" : WANT_SMTP ? "requested, but port 25 blocked" : "off",
    status: { verified: by("verified"), likely: by("likely"), "catch-all": by("catch-all"), guess: by("guess"), invalid: by("invalid") },
    avgConfidence: Math.round(emails.reduce((n, e) => n + e.confidence, 0) / emails.length),
    providers,
    pagesFetched: results.reduce((n, r) => n + r.pages, 0),
    publishedAddressesAtCompanyDomains: results.reduce((n, r) => n + r.published, 0),
    personStyleAddresses: results.reduce((n, r) => n + r.personal, 0),
    foundersByInferredPattern: inferred,
    personStyleShapes: results.flatMap((r) => r.shapes).reduce<Record<string, number>>((acc, x) => ((acc[x] = (acc[x] ?? 0) + 1), acc), {}),
    startupsWithCompanyPattern: startups.filter((_, i) => results[i].emails.some((e) => e.evidence.some((x) => x.startsWith("Company pattern")))).length,
    runtimeSeconds: Math.round((Date.now() - t0) / 1000),
  };
  writeFileSync(path.join(DATA, "email-report.json"), JSON.stringify(report, null, 2));
  console.log(report);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
