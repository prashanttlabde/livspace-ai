"use client";

import { track } from "@/lib/track";
import type { Lang } from "@/lib/i18n";
import { useT } from "./useT";

const OPTIONS: { value: Lang; label: string; aria: string }[] = [
  { value: "en", label: "EN", aria: "English" },
  { value: "hi", label: "हिं", aria: "हिंदी" },
];

export default function LangToggle() {
  const { lang, t, setLang } = useT();
  return (
    <div role="group" aria-label={t.langToggleAria} className="flex overflow-hidden rounded-md border border-line text-xs font-semibold">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.value}
          aria-label={o.aria}
          aria-pressed={lang === o.value}
          onClick={() => {
            if (lang === o.value) return;
            setLang(o.value);
            if (o.value === "hi") track("language_hindi");
          }}
          className={`px-3 py-2 ${lang === o.value ? "bg-ink text-bg" : "bg-bg text-muted hover:text-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
