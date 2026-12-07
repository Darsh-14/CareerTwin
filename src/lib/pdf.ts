"use client";

/** Reads a PDF in the browser with pdf.js (nothing is uploaded) and rebuilds lines from text positions. */
export async function pdfToText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let p = 1; p <= Math.min(doc.numPages, 5); p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      // Group text items into lines by their y position, then sort each line by x.
      const rows = new Map<number, { x: number; s: string }[]>();
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 2) * 2;
        const x = item.transform[4];
        const row = rows.get(y) ?? [];
        row.push({ x, s: item.str });
        rows.set(y, row);
      }
      const lines = [...rows.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([, items]) =>
          items
            .sort((a, b) => a.x - b.x)
            .map((i) => i.s)
            .join(" ")
            .replace(/\s{2,}/g, " ")
            .trim(),
        );
      pages.push(lines.join("\n"));
    }
    return pages.join("\n");
  } finally {
    // Each getDocument starts its own worker; destroy it so repeated uploads don't leak workers.
    void task.destroy();
  }
}

/** A readable reason for a pdf.js failure (password-protected, not really a PDF, …). */
export function pdfErrorMessage(e: unknown): string {
  const name = e instanceof Error ? e.name : "";
  if (name === "PasswordException") return "This PDF is password-protected. Remove the password, or paste your CV as text instead.";
  if (name === "InvalidPDFException") return "That file isn't a valid PDF (it may be damaged or renamed). Try another file, or paste the text instead.";
  return "Couldn't read that PDF. Try pasting the text instead.";
}
