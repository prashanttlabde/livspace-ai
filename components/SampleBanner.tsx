"use client";

import Link from "next/link";
import { useT } from "./useT";

export default function SampleBanner() {
  const { t } = useT();
  return (
    <footer className="bg-ink px-5 py-8 text-center text-sm text-bg/85">
      <p className="font-medium">{t.footer1}</p>
      <p className="mt-1 text-bg/70">{t.footer2}</p>
      <p className="mt-1 text-bg/70">{t.footer3}</p>
      <p className="mt-3 text-xs">
        <Link href="/metrics" className="text-bg/60 underline underline-offset-2 hover:text-bg">
          Demo metrics
        </Link>
      </p>
    </footer>
  );
}
