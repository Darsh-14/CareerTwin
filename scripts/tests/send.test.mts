// Proves /api/send can only email SELF_EMAIL: a fake SMTP server records the RCPT TO it receives.
import net from "node:net";
const rcpts: string[] = [];
const server = net.createServer((sock) => {
  sock.write("220 fake ESMTP\r\n");
  let data = false;
  sock.on("data", (buf) => {
    for (const line of buf.toString().split("\r\n").filter(Boolean)) {
      if (data) { if (line === ".") { data = false; sock.write("250 queued\r\n"); } continue; }
      const cmd = line.slice(0, 4).toUpperCase();
      if (cmd === "EHLO" || cmd === "HELO") sock.write("250-fake\r\n250 AUTH PLAIN LOGIN\r\n");
      else if (cmd === "AUTH") sock.write("235 ok\r\n");
      else if (cmd === "MAIL") sock.write("250 ok\r\n");
      else if (cmd === "RCPT") { rcpts.push(line); sock.write("250 ok\r\n"); }
      else if (cmd === "DATA") { data = true; sock.write("354 go\r\n"); }
      else if (cmd === "QUIT") { sock.write("221 bye\r\n"); sock.end(); }
      else sock.write("250 ok\r\n");
    }
  });
});
await new Promise<void>((r) => server.listen(2526, r));
Object.assign(process.env, { SMTP_HOST: "127.0.0.1", SMTP_PORT: "2526", SMTP_USER: "me@test.local", SMTP_PASS: "x", SELF_EMAIL: "me@test.local" });
const { POST } = await import("../../src/app/api/send/route");
const json = { "content-type": "application/json" };
// Tries every way to add a recipient: to/cc/bcc/replyTo fields and CRLF header injection in subject and name.
const res = await POST(new Request("http://x/api/send", { method: "POST", headers: json, body: JSON.stringify({ subject: "Hi\r\nBcc: bcc@evil.com", body: "Hello", founderName: "Some Founder\r\nCc: cc@evil.com", to: "founder@startup.com", cc: "cc@evil.com", bcc: ["bcc@evil.com"], replyTo: "r@evil.com" }) }));
console.log(res.status, await res.json());
// A cross-site page must not be able to trigger a send (CSRF), and huge bodies are refused.
const csrf = await POST(new Request("http://x/api/send", { method: "POST", headers: { ...json, origin: "https://evil.example", host: "x" }, body: JSON.stringify({ subject: "a", body: "b" }) }));
const big = await POST(new Request("http://x/api/send", { method: "POST", headers: json, body: JSON.stringify({ subject: "a", body: "x".repeat(1_000_000) }) }));
console.log("cross-origin:", csrf.status, "oversized:", big.status);
console.log("RCPT seen by SMTP server:", rcpts);
const ok = res.status === 200 && csrf.status === 403 && big.status === 413 && rcpts.length === 1 && rcpts[0].includes("me@test.local") && !/founder@|evil/.test(rcpts.join());
console.log(ok ? "PASS: only SELF_EMAIL received it" : "FAIL");
if (!ok) process.exitCode = 1;
server.close();
