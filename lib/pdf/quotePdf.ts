import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { bookingTerms, type Quote } from "../engine";
import { GROUP_TITLE } from "../engine/ratecard";
import { inr } from "../format";

const W = 595.28; // A4
const H = 841.89;
const M = 48;
const INK = rgb(0.169, 0.149, 0.133);
const MUTED = rgb(0.435, 0.408, 0.376);
const ACCENT = rgb(0.71, 0.412, 0.302);
const LINE = rgb(0.855, 0.831, 0.792);
const SOFT = rgb(0.984, 0.941, 0.863);

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const load = (f: string) => readFile(path.join(FONT_DIR, f));

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
  extRegular: PDFFont; // has the rupee sign
  extBold: PDFFont;
}

/** Splits text into runs, using the extended font for any character the main font lacks (like the rupee sign). */
function runs(text: string, main: PDFFont, ext: PDFFont): { text: string; font: PDFFont }[] {
  const mainSet = new Set(main.getCharacterSet());
  const extSet = new Set(ext.getCharacterSet());
  const out: { text: string; font: PDFFont }[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const font = mainSet.has(cp) ? main : extSet.has(cp) ? ext : main;
    const safe = mainSet.has(cp) || extSet.has(cp) ? ch : "?";
    const last = out[out.length - 1];
    if (last && last.font === font) last.text += safe;
    else out.push({ text: safe, font });
  }
  return out;
}

export async function buildQuotePdf(quote: Quote): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle("Sample quote (student project)");
  pdf.setAuthor("Clear Quote AI (student concept)");
  const [reg, bold, extReg, extBold] = await Promise.all([
    load("NotoSans-latin-400.woff"), load("NotoSans-latin-600.woff"),
    load("NotoSans-latin-ext-400.woff"), load("NotoSans-latin-ext-600.woff"),
  ]);
  const fonts: Fonts = {
    regular: await pdf.embedFont(reg, { subset: true }),
    bold: await pdf.embedFont(bold, { subset: true }),
    extRegular: await pdf.embedFont(extReg, { subset: true }),
    extBold: await pdf.embedFont(extBold, { subset: true }),
  };

  const pages: PDFPage[] = [];
  let page = pdf.addPage([W, H]);
  pages.push(page);
  let y = H - M;

  const widthOf = (t: string, size: number, isBold = false) =>
    runs(t, isBold ? fonts.bold : fonts.regular, isBold ? fonts.extBold : fonts.extRegular).reduce((s, r) => s + r.font.widthOfTextAtSize(r.text, size), 0);

  const text = (t: string, x: number, yy: number, size: number, o: { bold?: boolean; color?: ReturnType<typeof rgb>; right?: boolean; spacing?: number } = {}) => {
    const main = o.bold ? fonts.bold : fonts.regular;
    const ext = o.bold ? fonts.extBold : fonts.extRegular;
    let cx = o.right ? x - widthOf(t, size, o.bold) : x;
    if (o.spacing) {
      for (const ch of t) {
        const r = runs(ch, main, ext)[0];
        page.drawText(r.text, { x: cx, y: yy, size, font: r.font, color: o.color ?? INK });
        cx += r.font.widthOfTextAtSize(r.text, size) + o.spacing;
      }
      return;
    }
    for (const r of runs(t, main, ext)) {
      page.drawText(r.text, { x: cx, y: yy, size, font: r.font, color: o.color ?? INK });
      cx += r.font.widthOfTextAtSize(r.text, size);
    }
  };

  const wrap = (t: string, size: number, maxW: number, isBold = false): string[] => {
    const lines: string[] = [];
    let cur = "";
    for (const word of t.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word;
      if (widthOf(next, size, isBold) <= maxW) cur = next;
      else {
        if (cur) lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  };

  const ensure = (needed: number) => {
    if (y - needed < M + 40) {
      page = pdf.addPage([W, H]);
      pages.push(page);
      y = H - M;
    }
  };

  const paragraph = (t: string, x: number, size: number, maxW: number, o: { bold?: boolean; color?: ReturnType<typeof rgb>; gap?: number } = {}) => {
    for (const line of wrap(t, size, maxW, o.bold)) {
      ensure(size * 1.5);
      text(line, x, y, size, o);
      y -= size * 1.5;
    }
    y -= o.gap ?? 0;
  };

  const rule = () => {
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: LINE });
  };

  // ---- Header
  text("CLEAR QUOTE", M, y - 14, 15, { bold: true, spacing: 3.2 });
  page.drawLine({ start: { x: M, y: y - 22 }, end: { x: M + 28, y: y - 22 }, thickness: 1.2, color: ACCENT });
  text("student concept for a home-interiors brand", M, y - 36, 8, { color: MUTED });
  text("SAMPLE QUOTE", W - M, y - 14, 10, { bold: true, color: ACCENT, right: true });
  y -= 62;
  rule();
  y -= 30;

  // ---- Total
  const { bhk, city, carpetAreaSqft } = quote.inputs;
  text(`${bhk}BHK · ${city} · ${carpetAreaSqft} sqft`, M, y, 10, { color: MUTED });
  y -= 38;
  text(inr(quote.total), M, y, 32, { bold: true });
  y -= 18;
  text("all-in, incl. GST and installation", M, y, 9.5, { color: MUTED });
  y -= 30;

  // locked / could change bar
  const barW = W - 2 * M;
  const lockedW = quote.total > 0 ? (barW * quote.locked) / quote.total : barW;
  page.drawRectangle({ x: M, y, width: barW, height: 8, color: SOFT });
  page.drawRectangle({ x: M, y, width: lockedW, height: 8, color: INK });
  page.drawRectangle({ x: M + lockedW, y, width: Math.max(2, barW - lockedW), height: 8, color: ACCENT });
  y -= 18;
  text(`Locked ${inr(quote.locked)}`, M, y, 10.5, { bold: true });
  text(`Could change up to ${inr(quote.couldChange.max)}, for ${quote.couldChange.reasons.length} named reasons`, W - M, y, 10.5, { right: true });
  y -= 24;

  if (quote.fit || quote.changes) {
    const lines: string[] = [];
    if (quote.originalTotal !== undefined && quote.originalTotal !== quote.total) lines.push(`Original quote: ${inr(quote.originalTotal)}`);
    if (quote.fit) {
      lines.push(quote.fit.overBy > 0 ? `${inr(quote.fit.overBy)} over the ${inr(quote.fit.budget)} budget, even with the leanest options.` : `Fitted to the ${inr(quote.fit.budget)} budget, ${inr(quote.fit.spareBy)} to spare.`);
    }
    for (const c of quote.changes ?? []) lines.push(`${GROUP_TITLE[c.group]}: ${c.from} to ${c.to}, saves ${inr(c.saves)}`);
    ensure(lines.length * 15 + 20);
    page.drawRectangle({ x: M, y: y - lines.length * 15 - 6, width: barW, height: lines.length * 15 + 12, color: rgb(0.953, 0.894, 0.863) });
    let ty = y - 8;
    for (const l of lines) {
      text(l, M + 10, ty - 4, 9.5);
      ty -= 15;
    }
    y -= lines.length * 15 + 26;
  }

  // ---- Item table
  ensure(60);
  text("ITEMS", M, y, 9, { bold: true, color: MUTED, spacing: 1.4 });
  y -= 10;
  rule();
  y -= 16;
  for (const l of quote.lines) {
    ensure(36);
    const i = l.label.indexOf(": ");
    const name = i > 0 ? l.label.slice(0, i) : l.label;
    const sub = i > 0 ? l.label.slice(i + 2) : l.status === "partly" ? "Could change, see reasons below" : "Fixed amount";
    text(name, M, y, 11, { bold: true });
    text(inr(l.price), W - M, y, 11, { bold: true, right: true });
    y -= 14;
    text(sub, M, y, 9, { color: MUTED });
    y -= 10;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: LINE });
    y -= 16;
  }

  // ---- Could change reasons
  y -= 4;
  ensure(90);
  text("WHAT COULD CHANGE, AND WHY", M, y, 9, { bold: true, color: MUTED, spacing: 1.4 });
  y -= 18;
  for (const r of quote.couldChange.reasons) {
    ensure(50);
    text(`${r.name} (up to ${inr(r.max)})`, M, y, 10.5, { bold: true });
    y -= 15;
    paragraph(r.text, M, 9.5, barW, { color: MUTED, gap: 6 });
  }

  // ---- Included / not included
  y -= 6;
  ensure(70);
  text("WHAT IS INCLUDED, AND WHAT IS NOT", M, y, 9, { bold: true, color: MUTED, spacing: 1.4 });
  y -= 18;
  for (const l of quote.lines) {
    ensure(70);
    text(l.label, M, y, 10.5, { bold: true });
    y -= 15;
    for (const t of l.includes) paragraph(`+  ${t}`, M + 6, 9.5, barW - 6);
    for (const t of l.excludes) paragraph(`–  Not included: ${t}`, M + 6, 9.5, barW - 6, { color: MUTED });
    paragraph(`Why this price: ${l.why}`, M + 6, 9, barW - 6, { color: MUTED, gap: 8 });
  }

  // ---- Booking terms
  ensure(90);
  const b = bookingTerms();
  text("BOOKING TERMS (SAMPLE)", M, y, 9, { bold: true, color: MUTED, spacing: 1.4 });
  y -= 18;
  paragraph(`Booking amount ${inr(b.amount)}, adjusted in your final price. ${b.refundWindowHours}-hour refund window. These are sample terms for a student project.`, M, 10, barW);

  // ---- Footer on every page
  pages.forEach((p, idx) => {
    page = p;
    page.drawLine({ start: { x: M, y: M + 26 }, end: { x: W - M, y: M + 26 }, thickness: 0.6, color: LINE });
    const foot = (t: string, yy: number, boldIt = false) => text(t, W / 2 - widthOf(t, 8, boldIt) / 2, yy, 8, { bold: boldIt, color: boldIt ? INK : MUTED });
    foot("Sample prices for a student project. Not a Livspace quote.", M + 14, true);
    foot("Student concept for a case study. Not affiliated with or endorsed by Livspace.", M + 3);
    text(`${idx + 1} / ${pages.length}`, W - M, M - 8, 8, { color: MUTED, right: true });
  });

  return pdf.save();
}
