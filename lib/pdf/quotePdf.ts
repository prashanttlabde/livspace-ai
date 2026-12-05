// fontkit's Devanagari shaper was compiled with a helper it expects as a global. Without this, Hindi PDFs crash.
import "regenerator-runtime/runtime";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { bookingTerms, type Quote } from "../engine";
import { inr } from "../format";
import { cityLabel, getDict, localizeLine, localizeReason, optionLabel, type Lang } from "../i18n";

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
  devaRegular: PDFFont; // Hindi
  devaBold: PDFFont;
}

/** Splits text into runs, picking the first font that has each character (Latin, then rupee sign, then Hindi). */
function runs(text: string, chain: PDFFont[]): { text: string; font: PDFFont }[] {
  const sets = chain.map((f) => new Set(f.getCharacterSet()));
  const out: { text: string; font: PDFFont }[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const i = sets.findIndex((set) => set.has(cp));
    const font = chain[i === -1 ? 0 : i];
    const safe = i === -1 ? "?" : ch;
    const last = out[out.length - 1];
    if (last && last.font === font) last.text += safe;
    else out.push({ text: safe, font });
  }
  return out;
}

export async function buildQuotePdf(quote: Quote, lang: Lang = "en"): Promise<Uint8Array> {
  const d = getDict(lang);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(d.pdf.title);
  pdf.setAuthor("Clear Quote AI (student concept)");
  const [reg, bold, extReg, extBold, devReg, devBold] = await Promise.all([
    load("NotoSans-latin-400.woff"), load("NotoSans-latin-600.woff"),
    load("NotoSans-latin-ext-400.woff"), load("NotoSans-latin-ext-600.woff"),
    load("NotoSansDevanagari-400.woff"), load("NotoSansDevanagari-600.woff"),
  ]);
  const fonts: Fonts = {
    regular: await pdf.embedFont(reg, { subset: true }),
    bold: await pdf.embedFont(bold, { subset: true }),
    extRegular: await pdf.embedFont(extReg, { subset: true }),
    extBold: await pdf.embedFont(extBold, { subset: true }),
    devaRegular: await pdf.embedFont(devReg, { subset: true }),
    devaBold: await pdf.embedFont(devBold, { subset: true }),
  };
  const chainOf = (isBold: boolean) => (isBold ? [fonts.bold, fonts.extBold, fonts.devaBold] : [fonts.regular, fonts.extRegular, fonts.devaRegular]);

  const pages: PDFPage[] = [];
  let page = pdf.addPage([W, H]);
  pages.push(page);
  let y = H - M;

  const widthOf = (t: string, size: number, isBold = false) =>
    runs(t, chainOf(isBold)).reduce((s, r) => s + r.font.widthOfTextAtSize(r.text, size), 0);

  const text = (t: string, x: number, yy: number, size: number, o: { bold?: boolean; color?: ReturnType<typeof rgb>; right?: boolean; spacing?: number } = {}) => {
    const chain = chainOf(!!o.bold);
    let cx = o.right ? x - widthOf(t, size, o.bold) : x;
    if (o.spacing) {
      for (const ch of t) {
        const r = runs(ch, chain)[0];
        page.drawText(r.text, { x: cx, y: yy, size, font: r.font, color: o.color ?? INK });
        cx += r.font.widthOfTextAtSize(r.text, size) + o.spacing;
      }
      return;
    }
    for (const r of runs(t, chain)) {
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
  text(d.tagline, M, y - 36, 8, { color: MUTED });
  text(d.pdf.sampleQuote, W - M, y - 14, 10, { bold: true, color: ACCENT, right: true });
  y -= 62;
  rule();
  y -= 30;

  // ---- Total
  const { bhk, city, carpetAreaSqft } = quote.inputs;
  text(d.pdf.summaryLine(bhk, cityLabel(city, lang), carpetAreaSqft), M, y, 10, { color: MUTED });
  y -= 38;
  text(inr(quote.total), M, y, 32, { bold: true });
  y -= 18;
  text(d.allIn, M, y, 9.5, { color: MUTED });
  y -= 30;

  // locked / could change bar
  const barW = W - 2 * M;
  const lockedW = quote.total > 0 ? (barW * quote.locked) / quote.total : barW;
  page.drawRectangle({ x: M, y, width: barW, height: 8, color: SOFT });
  page.drawRectangle({ x: M, y, width: lockedW, height: 8, color: INK });
  page.drawRectangle({ x: M + lockedW, y, width: Math.max(2, barW - lockedW), height: 8, color: ACCENT });
  y -= 18;
  text(`${d.locked} ${inr(quote.locked)}`, M, y, 10.5, { bold: true });
  text(d.pdf.lockedLine(quote.couldChange.reasons.length, inr(quote.couldChange.max)), W - M, y, 10.5, { right: true });
  y -= 24;

  if (quote.fit || quote.changes) {
    const lines: string[] = [];
    if (quote.originalTotal !== undefined && quote.originalTotal !== quote.total) lines.push(d.pdf.originalQuote(inr(quote.originalTotal)));
    if (quote.fit) {
      lines.push(quote.fit.overBy > 0 ? d.leanestOverShort(inr(quote.fit.overBy)) : d.fittedTo(inr(quote.fit.budget), inr(quote.fit.spareBy)));
    }
    for (const c of quote.changes ?? []) {
      lines.push(`${d.groupTier(d.group[c.group], optionLabel(c.group, c.fromTier, c.from, lang), optionLabel(c.group, c.toTier, c.to, lang))}, ${d.savesAmount(inr(c.saves))}`);
    }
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
  text(d.pdf.items, M, y, 9, { bold: true, color: MUTED, spacing: lang === "en" ? 1.4 : 0 });
  y -= 10;
  rule();
  y -= 16;
  for (const l of quote.lines) {
    ensure(36);
    const loc = localizeLine(l, lang);
    const sub = l.id === "civil" ? d.pdf.itemReasonsBelow : loc.sub;
    text(loc.name, M, y, 11, { bold: true });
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
  text(d.pdf.couldChangeHeading, M, y, 9, { bold: true, color: MUTED, spacing: lang === "en" ? 1.4 : 0 });
  y -= 18;
  for (const r of quote.couldChange.reasons) {
    ensure(50);
    const lr = localizeReason(r, lang);
    text(d.pdf.reasonLine(lr.name, inr(r.max)), M, y, 10.5, { bold: true });
    y -= 15;
    paragraph(lr.text, M, 9.5, barW, { color: MUTED, gap: 6 });
  }

  // ---- Included / not included
  y -= 6;
  ensure(70);
  text(d.pdf.includedHeading, M, y, 9, { bold: true, color: MUTED, spacing: lang === "en" ? 1.4 : 0 });
  y -= 18;
  for (const l of quote.lines) {
    ensure(70);
    const loc = localizeLine(l, lang);
    text(l.group in d.group ? `${loc.name}: ${loc.sub}` : loc.name, M, y, 10.5, { bold: true });
    y -= 15;
    for (const t of loc.includes) paragraph(`+  ${t}`, M + 6, 9.5, barW - 6);
    for (const t of loc.excludes) paragraph(`–  ${d.pdf.notIncludedPrefix}${t}`, M + 6, 9.5, barW - 6, { color: MUTED });
    paragraph(`${d.pdf.whyPrefix}${loc.why}`, M + 6, 9, barW - 6, { color: MUTED, gap: 8 });
  }

  // ---- Booking terms
  ensure(90);
  const b = bookingTerms();
  text(d.pdf.bookingHeading, M, y, 9, { bold: true, color: MUTED, spacing: lang === "en" ? 1.4 : 0 });
  y -= 18;
  paragraph(d.bookingText(inr(b.amount), b.refundWindowHours), M, 10, barW);

  // ---- Footer on every page
  pages.forEach((p, idx) => {
    page = p;
    page.drawLine({ start: { x: M, y: M + 26 }, end: { x: W - M, y: M + 26 }, thickness: 0.6, color: LINE });
    const foot = (t: string, yy: number, boldIt = false) => text(t, W / 2 - widthOf(t, 8, boldIt) / 2, yy, 8, { bold: boldIt, color: boldIt ? INK : MUTED });
    foot(d.footer1, M + 14, true);
    foot(d.footer2, M + 3);
    text(d.pdf.pageOf(idx + 1, pages.length), W - M, M - 8, 8, { color: MUTED, right: true });
  });

  return pdf.save();
}
