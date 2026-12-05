"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getDict, type Dict, type Lang } from "@/lib/i18n";
import { getLang, getServerLang, setLang, subscribe } from "@/lib/i18n/store";

/** The current language and its words. Server render and first paint are English, then it switches. */
export function useT(): { lang: Lang; t: Dict; setLang: (l: Lang) => void } {
  const lang = useSyncExternalStore(subscribe, getLang, getServerLang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return { lang, t: getDict(lang), setLang };
}
