"use client";

import { useT } from "./useT";

export default function Sections() {
  const { t } = useT();
  return (
    <div className="bg-bg">
      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
        <h2 className="font-serif text-2xl font-semibold sm:text-3xl">{t.howTitle}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {t.steps.map(([title, text], i) => (
            <li key={title} className="rounded-card border border-line bg-surface p-5">
              <span className="font-serif text-2xl text-accent">{i + 1}</span>
              <p className="mt-2 font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 sm:px-8">
        <h2 className="font-serif text-2xl font-semibold sm:text-3xl">{t.lockedTitle}</h2>
        <p className="mt-3 max-w-2xl text-muted">{t.lockedIntro}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[t.reasonOne, t.reasonTwo].map((r) => (
            <div key={r.name} className="rounded-card bg-warn-soft p-5">
              <p className="font-semibold">{r.name}</p>
              <p className="mt-1 text-sm text-muted">{r.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-16 sm:px-8">
        <div className="rounded-card border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-serif text-2xl font-semibold sm:text-3xl">{t.promiseTitle}</h2>
          <p className="mt-3 max-w-2xl text-muted">{t.promiseText}</p>
        </div>
      </section>
    </div>
  );
}
