/**
 * Optional server-side TEST send.
 *
 * Off unless SMTP_* and SELF_EMAIL are set in .env.local (never committed). When on, the recipient is
 * ALWAYS SELF_EMAIL: whatever the client asks for is ignored, so a founder can never be emailed from here.
 * The main path needs no setup: the UI's "Open in Gmail" compose link.
 */
import nodemailer from "nodemailer";

const env = () => {
  const port = Number(process.env.SMTP_PORT || 465);
  return {
    host: process.env.SMTP_HOST,
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : 465,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    self: process.env.SELF_EMAIL,
  };
};
const configured = () => {
  const e = env();
  return Boolean(e.host && e.user && e.pass && e.self);
};

// Tiny in-memory rate limit: protects the SMTP account if the endpoint is exposed.
// Global (not per IP) and per server instance; bounded at LIMIT entries.
const hits: number[] = [];
const LIMIT = 10; // per minute
const MAX_BYTES = 32_000; // subject 200 + body 5000 chars, JSON-escaped, fits easily

// Strip control chars (CR/LF, NEL, line/paragraph separators, bidi overrides) from header text.
// nodemailer already encodes headers; this is defence in depth.
const oneLine = (s: string) => s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g, " ");

/** Reads the body as text, refusing anything over MAX_BYTES (also when Content-Length is absent or lies). */
async function readCapped(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BYTES) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Blocks cross-site form/fetch posts (CSRF): browsers always send Origin on cross-origin POSTs. */
function sameOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser client (curl, tests)
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function GET() {
  return Response.json({ configured: configured() });
}

export async function POST(request: Request) {
  if (!configured()) {
    return Response.json({ error: "not-configured", message: "Server test send is off. Set SMTP_* and SELF_EMAIL in .env.local." }, { status: 501 });
  }
  if (!sameOrigin(request)) return Response.json({ error: "forbidden-origin" }, { status: 403 });
  // Requiring JSON forces a CORS preflight for any cross-origin fetch, which this route never answers.
  if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return Response.json({ error: "unsupported-media-type" }, { status: 415 });
  }

  const raw = await readCapped(request);
  if (raw === null) return Response.json({ error: "too-large" }, { status: 413 });
  let payload: { subject?: unknown; body?: unknown; founderName?: unknown; founderEmail?: unknown };
  try {
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }
  if (!payload || typeof payload !== "object") return Response.json({ error: "bad-json" }, { status: 400 });
  const subject = typeof payload.subject === "string" ? oneLine(payload.subject).slice(0, 200) : "";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 5000) : "";
  const founderName = (typeof payload.founderName === "string" && oneLine(payload.founderName).trim().slice(0, 100)) || "the founder";
  if (!subject.trim() || !body.trim()) return Response.json({ error: "empty" }, { status: 400 });

  // Only well-formed requests count toward the limit, so junk can't lock out real test sends.
  const now = Date.now();
  while (hits.length && now - hits[0] > 60_000) hits.shift();
  if (hits.length >= LIMIT) return Response.json({ error: "rate-limited" }, { status: 429, headers: { "Retry-After": "60" } });
  hits.push(now);

  const e = env();
  const transport = nodemailer.createTransport({
    host: e.host,
    port: e.port,
    secure: e.port === 465,
    auth: { user: e.user, pass: e.pass },
    // Fail fast instead of nodemailer's minutes-long defaults.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  try {
    const info = await transport.sendMail({
      from: e.user,
      to: e.self, // forced: test mode only ever emails yourself
      subject: `[CareerTwin test → ${founderName}] ${subject}`,
      text: `${body}\n\n—\nTest send from CareerTwin. In live mode this would go to ${founderName}. No founder was emailed.`,
    });
    return Response.json({ ok: true, to: e.self, id: info.messageId });
  } catch (err) {
    const code = (err as { code?: string }).code;
    console.error("send failed:", code, (err as Error).message);
    // Don't echo raw SMTP server responses to the client; map to a short hint.
    const message =
      code === "EAUTH" ? "SMTP login failed. Check SMTP_USER / SMTP_PASS (Gmail needs an App Password)."
      : code === "ETIMEDOUT" || code === "ECONNECTION" || code === "ESOCKET" || code === "EDNS" ? "Could not reach the SMTP server. Check SMTP_HOST / SMTP_PORT."
      : "The SMTP server rejected the message.";
    return Response.json({ error: "smtp-failed", message }, { status: 502 });
  } finally {
    transport.close();
  }
}
