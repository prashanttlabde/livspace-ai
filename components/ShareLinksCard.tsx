"use client";

import type { ShareLinks } from "@/lib/share";
import CopyLinkButton from "./CopyLinkButton";

const pill =
  "rounded-full border border-line bg-bg px-4 py-2 text-sm text-muted transition-colors hover:border-ink hover:text-ink";

/** Shown when the assistant saved the quote for the customer. */
export default function ShareLinksCard({ share }: { share: ShareLinks | null }) {
  if (!share) {
    return <div className="mt-3 rounded-card border border-line bg-surface p-4 text-sm">Sharing isn&apos;t switched on in this demo.</div>;
  }
  return (
    <div className="mt-3 rounded-card border border-line bg-surface p-4 text-sm">
      <p className="font-medium">Your quote link is ready</p>
      <p className="mt-1 break-all text-xs text-muted">{share.url}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a className={pill} href={share.pdfUrl}>
          Download PDF
        </a>
        <a className={pill} href={share.whatsappUrl} target="_blank" rel="noreferrer">
          Share on WhatsApp
        </a>
        <CopyLinkButton className={pill} url={share.url} />
      </div>
    </div>
  );
}
