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
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SEED, type SeedStartup } from "../data/seed";
import type { Founder, Startup } from "../src/lib/types";

import { TODAY, dns, fetchRobots, get, htmlToText, letters, robotsAllows, sleep, slug } from "./lib/web";

const OUT = path.join(__dirname, "..", "data");
const PAGES = ["/", "/about", "/about-us", "/company", "/team", "/our-team", "/leadership", "/careers", "/jobs"];

async function checkSite(s: SeedStartup) {
  const origin = new URL(s.website).origin;
  const robots = await fetchRobots(origin);
  const pages: { url: string; text: string }[] = [];
  let careersUrl: string | undefined;
  let reachable = false;
  const skippedByRobots: string[] = [];
  let homeUrl: string | undefined; // set from the "/" fetch below (PAGES[0]), only if robots.txt allows it

  for (const p of PAGES) {
    if (!robotsAllows(robots, p)) {
      skippedByRobots.push(p);
      continue;
    }
    const r = await get(origin + p);
    await sleep(250); // be polite
    if (!r?.ok) continue;
    if (p === "/") {
      reachable = true;
      homeUrl = r.url;
    }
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
  // ids are slugs of names: two seed entries that slug the same would silently collide in the app's lookups.
  for (const ids of [startups.map((s) => s.id), founders.map((f) => f.id)]) {
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) throw new Error(`Duplicate id "${dup}" in data/seed.ts`);
  }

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
