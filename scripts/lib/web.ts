/** Shared helpers for the data scripts: polite fetching, robots.txt, DNS via public resolvers. */
import { promises as dnsp } from "node:dns";

export const UA = "CareerTwinBot/0.1 (student research project; +https://github.com/Darsh-14/CareerTwin; respects robots.txt)";
// Date in IST (the project's timezone), not UTC.
export const TODAY = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

// Use public resolvers explicitly: a local resolver (127.0.0.1 here) may refuse MX queries.
export const dns = new dnsp.Resolver({ timeout: 5000, tries: 2 });
dns.setServers(["1.1.1.1", "8.8.8.8"]);

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const letters = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function get(url: string, timeoutMs = 10000): Promise<{ ok: boolean; status: number; url: string; text: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,text/plain;q=0.9,*/*;q=0.5" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = res.ok ? await res.text() : (await res.body?.cancel(), "");
    return { ok: res.ok, status: res.status, url: res.url, text };
  } catch {
    return null;
  }
}

const DISALLOW_ALL = ["User-agent: *", "Disallow: /"].join("\n");

/**
 * robots.txt for an origin, per RFC 9309: 2xx → its rules; 4xx → no rules (allow all);
 * 5xx or unreachable → treat the whole site as disallowed.
 */
export async function fetchRobots(origin: string): Promise<string> {
  const r = await get(origin + "/robots.txt");
  if (!r || r.status >= 500) return DISALLOW_ALL;
  return r.ok ? r.text : "";
}

/**
 * Minimal robots.txt parser. Uses the group naming our bot if there is one, otherwise the "User-agent: *" group
 * (RFC 9309: a specific group replaces the * group, it doesn't add to it).
 */
export function robotsAllows(robots: string, pathname: string): boolean {
  const ours = UA.split("/")[0].toLowerCase();
  const lines = robots.split(/\r?\n/).map((l) => l.replace(/#.*/, "").trim());
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let inAgentBlock = false;
  for (const line of lines) {
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const [, k, v] = m;
    const key = k.toLowerCase();
    if (key === "user-agent") {
      if (!inAgentBlock) groups.push({ agents: [], rules: [] });
      inAgentBlock = true;
      groups[groups.length - 1].agents.push(v.toLowerCase());
      continue;
    }
    inAgentBlock = false;
    const g = groups[groups.length - 1];
    if (!g) continue;
    if (key === "disallow" && v) g.rules.push({ allow: false, path: v });
    if (key === "allow" && v) g.rules.push({ allow: true, path: v });
  }
  const mine = groups.filter((g) => g.agents.some((a) => a && a !== "*" && ours.startsWith(a)));
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  // Longest matching rule wins; on a tie Allow wins (Google semantics). Supports * and $.
  let best: { allow: boolean; len: number } = { allow: true, len: -1 };
  for (const r of rules) {
    const re = new RegExp("^" + r.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(pathname) && (r.path.length > best.len || (r.path.length === best.len && r.allow))) best = { allow: r.allow, len: r.path.length };
  }
  return best.allow;
}

export function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&");
}
