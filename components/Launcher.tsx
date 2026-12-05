"use client";

import { useT } from "./useT";

export default function Launcher({ show, unread, onClick }: { show: boolean; unread: boolean; onClick: () => void }) {
  const { t } = useT();
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={unread ? t.launcherUnreadAria : t.launcherAria}
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-ink font-serif text-base font-semibold text-bg shadow-lg transition-transform hover:scale-105"
    >
      CQ
      {unread && <span className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-ink bg-accent" aria-hidden="true" />}
    </button>
  );
}
