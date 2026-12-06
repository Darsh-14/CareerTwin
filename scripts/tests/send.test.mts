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
const res = await POST(new Request("http://x/api/send", { method: "POST", body: JSON.stringify({ subject: "Hi", body: "Hello", founderName: "Some Founder", to: "founder@startup.com" }) }));
console.log(res.status, await res.json());
console.log("RCPT seen by SMTP server:", rcpts);
console.log(rcpts.length === 1 && rcpts[0].includes("me@test.local") && !rcpts.join().includes("founder@") ? "PASS: only SELF_EMAIL received it" : "FAIL");
server.close();
