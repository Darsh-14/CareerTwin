/**
 * Builds data/startups.json + data/founders.json from data/seed.ts and checks every record independently.
 *
 * Checks per startup (free, no API keys):
 *   1. DNS: domain resolves (A/AAAA) and has MX records (can receive mail; needed later for founder emails).
 *   2. Company site: fetch home + a few "about/team/careers" pages, ONLY if robots.txt allows them.
 *      A founder counts as "company-site" verified when their name appears on the company's own pages.
 *   3. Wikipedia (public MediaWiki API, allowed for bots with a descriptive UA): founder name appears in the
 *      company's article → "wikipedia" verified.
 *   4. Careers page detected → stored as careersUrl (a hiring signal).
 *
 * Usage: npx tsx scripts/build-db.ts
 */
import { promises as dnsp } from "node:dns";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SEED, type SeedStartup } from "../data/seed";
import type { Founder, Startup } from "../src/lib/types";

const UA = "CareerTwinBot/0.1 (student research project; respects robots.txt)";
// Date in IST (the project's timezone), not UTC.
const TODAY = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

// Use public resolvers explicitly: a local resolver (127.0.0.1 here) may refuse MX queries.
const dns = new dnsp.Resolver({ timeout: 5000, tries: 2 });
dns.setServers(["1.1.1.1", "8.8.8.8"]);
const OUT = path.join(__dirname, "..", "data");
const PAGES = ["/", "/about", "/about-us", "/company", "/team", "/our-team", "/leadership", "/careers", "/jobs"];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const letters = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string, timeoutMs = 10000): Promise<{ ok: boolean; url: string; text: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,text/plain;q=0.9,*/*;q=0.5" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = res.ok ? await res.text() : "";
    return { ok: res.ok, url: res.url, text };
  } catch {
    return null;
  }
}

/** Minimal robots.txt parser: collects Disallow/Allow rules for "User-agent: *" (and our own UA). */
function robotsAllows(robots: string, pathname: string): boolean {
  const lines = robots.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim());
  let applies = false;
  let inAgentBlock = false;
  const rules: { allow: boolean; path: string }[] = [];
  for (const line of lines) {
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const [, k, v] = m;
    const key = k.toLowerCase();
    if (key === "user-agent") {
      if (!inAgentBlock) applies = false;
      inAgentBlock = true;
      if (v === "*" || UA.toLowerCase().startsWith(v.toLowerCase())) applies = true;
      continue;
    }
    inAgentBlock = false;
    if (!applies) continue;
    if (key === "disallow" && v) rules.push({ allow: false, path: v });
    if (key === "allow" && v) rules.push({ allow: true, path: v });
  }
  // Longest matching rule wins (Google semantics). Supports * and $.
  let best: { allow: boolean; len: number } = { allow: true, len: -1 };
  for (const r of rules) {
    const re = new RegExp("^" + r.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(pathname) && r.path.length > best.len) best = { allow: r.allow, len: r.path.length };
  }
  return best.allow;
}

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&");
}

async function checkSite(s: SeedStartup) {
  const origin = new URL(s.website).origin;
  const robotsRes = await get(origin + "/robots.txt");
  const robots = robotsRes?.ok ? robotsRes.text : "";
  const pages: { url: string; text: string }[] = [];
  let careersUrl: string | undefined;
  let reachable = false;
  const skippedByRobots: string[] = [];
  const homeUrl = (await get(origin + "/"))?.url;

  for (const p of PAGES) {
    if (!robotsAllows(robots, p)) {
      skippedByRobots.push(p);
      continue;
    }
    const r = await get(origin + p);
    await sleep(250); // be polite
    if (!r?.ok) continue;
    if (p === "/") reachable = true;
    // Ignore pages that just redirect back to the homepage.
    if (p !== "/" && homeUrl && r.url.replace(/\/$/, "") === homeUrl.replace(/\/$/, "")) continue;
    pages.push({ url: r.url, text: letters(htmlToText(r.text)) });
    if ((p === "/careers" || p === "/jobs") && !careersUrl) careersUrl = r.url;
  }
  return { reachable, pages, careersUrl, skippedByRobots };
}

// Wikipedia asks bots to make requests serially; run every API call through one queue with spacing + retry.
const WIKI_API = "https://en.wikipedia.org/w/api.php";
// Successful responses are cached on disk so re-runs don't hit the API again.
const CACHE_DIR = path.join(__dirname, "..", ".cache");
const CACHE_FILE = path.join(CACHE_DIR, "wikipedia.json");
const wikiCache: Record<string, unknown> = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, "utf8")) : {};
const saveWikiCache = () => {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(wikiCache));
};
type WikiJson = { query?: { search?: { title: string }[]; pages?: Record<string, unknown> } };
let wikiChain: Promise<unknown> = Promise.resolve();
function wikiGet(params: string): Promise<WikiJson | null> {
  if (params in wikiCache) return Promise.resolve(wikiCache[params] as WikiJson);
  const run = async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await sleep(attempt === 0 ? 1000 : 5000 * 2 ** (attempt - 1)); // 1s, then 5/10/20/40s back-off
      const r = await get(`${WIKI_API}?format=json&${params}`);
      if (!r?.ok) continue;
      try {
        const j = JSON.parse(r.text);
        wikiCache[params] = j;
        return j;
      } catch {
        /* rate-limit page; back off and retry */
      }
    }
    return null;
  };
  const p = wikiChain.then(run);
  wikiChain = p.catch(() => null);
  return p;
}

async function wikiSearch(q: string): Promise<string[]> {
  const j = await wikiGet(`action=query&list=search&srlimit=5&srsearch=${encodeURIComponent(q)}`);
  return (j?.query?.search ?? []).map((h: { title: string }) => h.title);
}

async function wikiArticle(title: string): Promise<{ url: string; text: string } | null> {
  const j = await wikiGet(`action=query&prop=extracts|info&inprop=url&explaintext=1&redirects=1&titles=${encodeURIComponent(title)}`);
  const page = Object.values(j?.query?.pages ?? {})[0] as { extract?: string; fullurl?: string; missing?: string } | undefined;
  if (!page || page.missing !== undefined || !page.extract) return null;
  return { url: page.fullurl!, text: letters(page.extract) };
}

/** The company's own article: exact title from the seed, else the first search hit whose title contains the name. */
async function wikipedia(s: SeedStartup): Promise<{ url: string; text: string } | null> {
  if (s.wikipedia) {
    const a = await wikiArticle(s.wikipedia);
    if (a) return a;
  }
  const hits = await wikiSearch(`"${s.name}" India`);
  const title = hits.find((t) => letters(t).startsWith(letters(s.name)));
  return title ? wikiArticle(title) : null;
}

/** A founder's own article (title = their name) that mentions the company. */
async function founderArticle(name: string, company: string): Promise<{ url: string } | null> {
  const hits = await wikiSearch(`"${name}" ${company}`);
  const title = hits.find((t) => letters(t.replace(/\s*\(.*\)$/, "")) === letters(name));
  if (!title) return null;
  const a = await wikiArticle(title);
  return a && a.text.includes(letters(company.replace(/\.(fit|ai|com)$/i, ""))) ? { url: a.url } : null;
}

async function mxFor(domain: string) {
  try {
    const mx = await dns.resolveMx(domain);
    return mx.sort((a, b) => a.priority - b.priority).map((m) => m.exchange.toLowerCase());
  } catch {
    return [];
  }
}

async function dnsOk(host: string) {
  try {
    const a = await dns.resolve4(host).catch(() => [] as string[]);
    const cname = a.length ? [] : await dns.resolveCname(host).catch(() => [] as string[]);
    return a.length > 0 || cname.length > 0;
  } catch {
    return false;
  }
}

async function processStartup(s: SeedStartup) {
  const host = new URL(s.website).hostname;
  const domain = host.replace(/^www\./, "");
  const id = slug(s.name);
  const [okDns, mx, site, wiki] = await Promise.all([dnsOk(host), mxFor(domain), checkSite(s), wikipedia(s)]);

  const startup: Startup = {
    id,
    name: s.name,
    website: s.website,
    domain,
    city: s.city,
    sectors: s.sectors,
    stage: s.stage,
    founded: s.founded,
    investors: s.investors ?? [],
    techStack: s.techStack ?? [],
    oneLiner: s.oneLiner,
    whyIdWorkThere: s.whyIdWorkThere,
    careersUrl: site.careersUrl,
    check: { dnsOk: okDns, mx, siteReachable: site.reachable, wikipediaUrl: wiki?.url, checkedOn: TODAY },
    sources: [
      { url: s.website, accessedOn: TODAY },
      ...(wiki ? [{ url: wiki.url, accessedOn: TODAY }] : []),
    ],
  };

  const founders: Founder[] = [];
  for (const f of s.founders) {
    const key = letters(f.name);
    const sitePage = site.pages.find((p) => p.text.includes(key));
    let wikiUrl = wiki && wiki.text.includes(key) ? wiki.url : undefined;
    if (!wikiUrl) wikiUrl = (await founderArticle(f.name, s.name))?.url;
    const onWiki = !!wikiUrl;
    const verifiedBy: Founder["verifiedBy"] = [];
    const sources: Founder["sources"] = [];
    if (sitePage) {
      verifiedBy.push("company-site");
      sources.push({ url: sitePage.url, accessedOn: TODAY });
    }
    if (onWiki) {
      verifiedBy.push("wikipedia");
      sources.push({ url: wikiUrl!, accessedOn: TODAY });
    }
    // Press/official URLs found by manual web search (recorded in the seed).
    if (f.press?.length) {
      verifiedBy.push("press");
      for (const url of f.press) sources.push({ url, accessedOn: TODAY });
    }
    founders.push({
      id: `${id}--${slug(f.name)}`,
      startupId: id,
      name: f.name,
      role: f.role,
      location: s.city,
      education: f.education ?? [],
      pastCompanies: f.pastCompanies ?? [],
      highlights: f.highlights ?? [],
      interests: [],
      verifiedBy,
      sources,
    });
  }

  return { startup, founders, skippedByRobots: site.skippedByRobots };
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
        process.stdout.write(".");
      }
    }),
  );
  process.stdout.write("\n");
  return out;
}

async function main() {
  console.log(`Checking ${SEED.length} startups…`);
  const results = await pool(SEED, 6, processStartup);
  const startups = results.map((r) => r.startup);
  const founders = results.flatMap((r) => r.founders);

  saveWikiCache();
  writeFileSync(path.join(OUT, "startups.json"), JSON.stringify(startups, null, 2));
  writeFileSync(path.join(OUT, "founders.json"), JSON.stringify(founders, null, 2));

  const v = (f: Founder) => f.verifiedBy.length > 0;
  const report = {
    generatedOn: TODAY,
    startups: startups.length,
    founders: founders.length,
    dnsOk: startups.filter((s) => s.check.dnsOk).length,
    withMx: startups.filter((s) => s.check.mx.length).length,
    siteReachable: startups.filter((s) => s.check.siteReachable).length,
    withCareersPage: startups.filter((s) => s.careersUrl).length,
    withWikipedia: startups.filter((s) => s.check.wikipediaUrl).length,
    foundersVerified: founders.filter(v).length,
    foundersVerifiedBySite: founders.filter((f) => f.verifiedBy.includes("company-site")).length,
    foundersVerifiedByWikipedia: founders.filter((f) => f.verifiedBy.includes("wikipedia")).length,
    foundersVerifiedByPress: founders.filter((f) => f.verifiedBy.includes("press")).length,
    foundersVerifiedBy2Plus: founders.filter((f) => f.verifiedBy.length >= 2).length,
    unverifiedFounders: founders.filter((f) => !v(f)).map((f) => `${f.name} (${f.startupId})`),
    problems: startups
      .filter((s) => !s.check.dnsOk || !s.check.mx.length || !s.check.siteReachable)
      .map((s) => ({ id: s.id, dnsOk: s.check.dnsOk, mx: s.check.mx.length, siteReachable: s.check.siteReachable })),
    robotsSkipped: results.filter((r) => r.skippedByRobots.length).map((r) => ({ id: r.startup.id, paths: r.skippedByRobots })),
  };
  writeFileSync(path.join(OUT, "validation-report.json"), JSON.stringify(report, null, 2));
  const { unverifiedFounders, problems, robotsSkipped, ...summary } = report;
  console.table(summary);
  console.log("Problems:", problems);
  console.log("Unverified founders:", unverifiedFounders);
  console.log("robots.txt skips:", robotsSkipped.length, "sites");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
