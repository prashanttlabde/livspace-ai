// A tiny store so the language choice survives reloads and never causes a hydration mismatch.
export type Lang = "en" | "hi";
const KEY = "cq-lang";
const listeners = new Set<() => void>();

export function getLang(): Lang {
  try {
    return localStorage.getItem(KEY) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
}
export const getServerLang = (): Lang => "en";

export function setLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode: the choice just lasts until reload */
  }
  document.documentElement.lang = lang;
  listeners.forEach((f) => f());
}

export function subscribe(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
