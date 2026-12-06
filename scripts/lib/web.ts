/** Shared helpers for the data scripts: polite fetching, robots.txt, DNS via public resolvers. */
import { promises as dnsp } from "node:dns";

export const UA = "CareerTwinBot/0.1 (student research project; respects robots.txt)";
// Date in IST (the project's timezone), not UTC.
export const TODAY = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

// Use public resolvers explicitly: a local resolver (127.0.0.1 here) may refuse MX queries.
export const dns = new dnsp.Resolver({ timeout: 5000, tries: 2 });
dns.setServers(["1.1.1.1", "8.8.8.8"]);

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const letters = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function get(url: string, timeoutMs = 10000): Promise<{ ok: boolean; url: string; text: string } | null> {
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
export function robotsAllows(robots: string, pathname: string): boolean {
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

export function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&");
}
