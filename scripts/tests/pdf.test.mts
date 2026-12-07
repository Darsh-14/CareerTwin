// Node check of the same line-rebuilding logic used in src/lib/pdf.ts, run on a real PDF.
import { readFileSync } from "node:fs";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { extractFacts } from "../../src/lib/extract";
const file = process.argv[2];
if (!file) {
  console.error("Usage: npx tsx scripts/tests/pdf.test.mts <path-to-cv.pdf>");
  process.exit(1);
}
const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)) }).promise;
const page = await doc.getPage(1);
const content = await page.getTextContent();
const rows = new Map<number, { x: number; s: string }[]>();
for (const item of content.items) {
  if (!("str" in item) || !item.str.trim()) continue;
  const y = Math.round(item.transform[5] / 2) * 2;
  rows.set(y, [...(rows.get(y) ?? []), { x: item.transform[4], s: item.str }]);
}
const text = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, it]) => it.sort((a, b) => a.x - b.x).map((i) => i.s).join(" ").replace(/\s{2,}/g, " ").trim()).join("\n");
console.log(text.split("\n").slice(0, 8).join("\n"));
console.log("…", text.length, "chars;", "facts:", JSON.stringify(extractFacts(text)).slice(0, 300));
