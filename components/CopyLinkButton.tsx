"use client";

import { useState } from "react";

/** Pass `url` when the link is known (works from server components), or `getUrl` to create it on click. */
export default function CopyLinkButton({ url, getUrl, className }: { url?: string; getUrl?: () => Promise<string | null>; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const link = url ?? (await getUrl?.()) ?? null;
        if (!link) return;
        try {
          await navigator.clipboard.writeText(link);
        } catch {
          window.prompt("Copy this link:", link);
          return;
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}
