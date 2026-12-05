import type { Group, QuoteLine, Tier } from "../engine/types";
import { en, type Dict } from "./en";
import { hi } from "./hi";
import { HI_ITEMS, HI_REASONS } from "./ratecard.hi";

export type Lang = "en" | "hi";
export type { Dict };

export const DICTS: Record<Lang, Dict> = { en, hi };
export const getDict = (lang: Lang): Dict => DICTS[lang] ?? en;
export const parseLang = (v: unknown): Lang => (v === "hi" ? "hi" : "en");

/** City names for display. Unknown cities are shown as written. */
export const cityLabel = (city: string, lang: Lang): string => getDict(lang).cities[city] ?? city;

export const optionLabel = (group: Group, tier: Tier, englishLabel: string, lang: Lang): string =>
  lang === "hi" ? (HI_ITEMS[`${group}:${tier}`]?.label ?? englishLabel) : englishLabel;

export interface LocalLine {
  name: string;
  /** The chosen option, or a short note for fixed lines. */
  sub: string;
  includes: string[];
  excludes: string[];
  why: string;
}

/** Display text for a quote line in the chosen language. Prices are never touched here. */
export function localizeLine(line: QuoteLine, lang: Lang): LocalLine {
  const d = getDict(lang);
  const sub = line.status === "partly" ? d.couldChangeSee : d.fixedAmount;
  if (lang === "hi") {
    const item = HI_ITEMS[line.optionId];
    if (item) {
      const isGroup = line.id in d.group;
      return {
        name: isGroup ? d.group[line.id as Group] : item.label,
        sub: isGroup ? item.label : sub,
        includes: item.includes,
        excludes: item.excludes,
        why: item.why,
      };
    }
  }
  const i = line.label.indexOf(": ");
  return {
    name: i > 0 ? line.label.slice(0, i) : line.label,
    sub: i > 0 ? line.label.slice(i + 2) : sub,
    includes: line.includes,
    excludes: line.excludes,
    why: line.why,
  };
}

export function localizeReason(r: { name: string; text: string }, lang: Lang): { name: string; text: string } {
  return lang === "hi" ? (HI_REASONS[r.name] ?? r) : r;
}
