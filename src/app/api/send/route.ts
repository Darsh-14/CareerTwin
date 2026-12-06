/**
 * Optional server-side TEST send.
 *
 * Off unless SMTP_* and SELF_EMAIL are set in .env.local (never committed). When on, the recipient is
 * ALWAYS SELF_EMAIL: whatever the client asks for is ignored, so a founder can never be emailed from here.
 * The main path needs no setup: the UI's "Open in Gmail" compose link.
 */
import nodemailer from "nodemailer";

const env = () => ({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 465),
  user: process.env.SMTP_USER,
  pass: process.env.SMTP_PASS,
  self: process.env.SELF_EMAIL,
});
const configured = () => {
  const e = env();
  return Boolean(e.host && e.user && e.pass && e.self);
};

// Tiny in-memory rate limit: protects the SMTP account if the endpoint is exposed.
const hits: number[] = [];
const LIMIT = 10; // per minute

export async function GET() {
  return Response.json({ configured: configured() });
}

export async function POST(request: Request) {
  if (!configured()) {
    return Response.json({ error: "not-configured", message: "Server test send is off. Set SMTP_* and SELF_EMAIL in .env.local." }, { status: 501 });
  }
  const now = Date.now();
  while (hits.length && now - hits[0] > 60_000) hits.shift();
  if (hits.length >= LIMIT) return Response.json({ error: "rate-limited" }, { status: 429 });
  hits.push(now);

  let payload: { subject?: unknown; body?: unknown; founderName?: unknown; founderEmail?: unknown };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }
  const subject = typeof payload.subject === "string" ? payload.subject.slice(0, 200) : "";
  const body = typeof payload.body === "string" ? payload.body.slice(0, 5000) : "";
  const founderName = typeof payload.founderName === "string" ? payload.founderName.slice(0, 100) : "the founder";
  if (!subject.trim() || !body.trim()) return Response.json({ error: "empty" }, { status: 400 });

  const e = env();
  const transport = nodemailer.createTransport({ host: e.host, port: e.port, secure: e.port === 465, auth: { user: e.user, pass: e.pass } });
  try {
    const info = await transport.sendMail({
      from: e.user,
      to: e.self, // forced: test mode only ever emails yourself
      subject: `[CareerTwin test → ${founderName}] ${subject}`,
      text: `${body}\n\n—\nTest send from CareerTwin. In live mode this would go to ${founderName}. No founder was emailed.`,
    });
    return Response.json({ ok: true, to: e.self, id: info.messageId });
  } catch (err) {
    console.error("send failed", err);
    return Response.json({ error: "smtp-failed", message: (err as Error).message }, { status: 502 });
  }
}
