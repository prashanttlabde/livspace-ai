"use client";

import { useState } from "react";
import type { Quote } from "@/lib/engine";
import type { ShareLinks } from "@/lib/share";
import CopyLinkButton from "./CopyLinkButton";

const pill =
  "rounded-full border border-line bg-bg px-4 py-2 text-sm text-muted transition-colors hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";

/** Download PDF, Share on WhatsApp, Copy link. The first click saves the quote and gets a link. */
export default function ShareRow({ quote }: { quote: Quote }) {
  const [links, setLinks] = useState<ShareLinks | null>(null);
  const [status, setStatus] = useState<"idle" | "busy" | "off" | "error">("idle");
  const [blocked, setBlocked] = useState(false);

  async function ensure(): Promise<ShareLinks | null> {
    if (links) return links;
    setStatus("busy");
    try {
      const res = await fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ quote }) });
      if (res.status === 503) return (setStatus("off"), null);
      if (!res.ok) return (setStatus("error"), null);
      const l = (await res.json()) as ShareLinks;
      setLinks(l);
      setStatus("idle");
      return l;
    } catch {
      setStatus("error");
      return null;
    }
  }

  async function whatsapp() {
    // Open the tab first (inside the click) so the browser doesn't block it, then point it at WhatsApp.
    const tab = window.open("", "_blank");
    const l = await ensure();
    if (!l) return void tab?.close();
    if (tab) tab.location.href = l.whatsappUrl;
    else setBlocked(true);
  }

  async function pdf() {
    const l = await ensure();
    if (l) window.location.assign(l.pdfUrl);
  }

  const busy = status === "busy";
  return (
    <>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={pdf} className={pill}>
          Download PDF
        </button>
        <button type="button" disabled={busy} onClick={whatsapp} className={pill}>
          Share on WhatsApp
        </button>
        <CopyLinkButton className={pill} getUrl={async () => (await ensure())?.url ?? null} />
      </div>
      <p role="status" className="mt-2 text-xs text-muted">
        {busy && "Creating your link…"}
        {status === "off" && "Sharing isn't switched on in this demo."}
        {status === "error" && "Couldn't create the link. Please try again."}
        {blocked && links && (
          <>
            Your browser blocked the new tab.{" "}
            <a className="text-accent underline" href={links.whatsappUrl} target="_blank" rel="noreferrer">
              Open WhatsApp
            </a>
          </>
        )}
      </p>
    </>
  );
}
