import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/** A compact printable companion. The JSON signature is the authoritative machine-verifiable package. */
export async function auditPdf(report: { id: string; payload: Record<string, unknown>; payloadHash: string; kid: string; expiresAt: string }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Cybergents cybersecurity accountability report");
  pdf.setAuthor("Cybergents");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const lines: { text: string; heading?: boolean }[] = [
    { text: "CYBERGENTS", heading: true }, { text: "Cybersecurity accountability report", heading: true },
    { text: `Report: ${report.id}` }, { text: `Generated: ${String(report.payload.generatedAt)}` },
    { text: `View: ${report.payload.redacted ? "Redacted external summary" : "Internal evidence review"}` },
    { text: `Signature key: ${report.kid}` }, { text: `Signature expiry: ${report.expiresAt}` },
    { text: `Payload SHA-256: ${report.payloadHash}` },
    { text: "Evidence coverage", heading: true },
  ];
  const coverage = report.payload.coverage as Record<string, { exported: number; total: number; truncated: boolean }> | undefined;
  for (const [name, row] of Object.entries(coverage ?? {})) lines.push({ text: `${name}: ${row.exported} exported / ${row.total} recorded${row.truncated ? " - TRUNCATED" : ""}` });
  lines.push({ text: "Controls and source guidance", heading: true });
  for (const c of report.payload.controls as { key: string; version: number; title: string; source_url: string }[] ?? []) {
    lines.push({ text: `${c.key} v${c.version}: ${c.title}` }, { text: c.source_url });
  }
  lines.push({ text: "Limitations and residual risks", heading: true });
  for (const limitation of report.payload.limitations as string[] ?? []) lines.push({ text: limitation });
  lines.push({ text: "Integrity verification", heading: true }, { text: "Download the corresponding signed JSON. Verify the JWS with independently trusted issuer public keys and compare its SHA-256 with the full JSON payload. This PDF is a printable summary and is not separately signed." });
  const pages = [];
  let page = pdf.addPage([612, 792]), y = 744;
  pages.push(page);
  const clean = (text: string) => text.normalize("NFKD").replace(/[^\x20-\x7e]/g, "?");
  for (const line of lines) {
    const words = clean(line.text).split(/\s+/), wrapped: string[] = []; let current = "";
    const selected = line.heading ? bold : font, size = line.heading ? 13 : 10;
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (selected.widthOfTextAtSize(candidate, size) > 510 && current) { wrapped.push(current); current = word; } else current = candidate;
    }
    if (current) wrapped.push(current);
    if (line.heading) y -= 10;
    for (const text of wrapped) {
      if (y < 60) { page = pdf.addPage([612, 792]); pages.push(page); y = 744; }
      page.drawText(text, { x: 50, y, size, font: selected, color: rgb(0, 0, 0) }); y -= 15;
    }
    y -= 5;
  }
  pages.forEach((p, i) => p.drawText(`Cybergents | ${i + 1} / ${pages.length} | Evidence review, not certification`, { x: 50, y: 30, size: 8, font }));
  return pdf.save();
}
