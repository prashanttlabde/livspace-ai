import type { Quote } from "./engine";
import type { Card } from "./llm/tools";

import type { Lang } from "./i18n";
import { getDict } from "./i18n";

export type StreamEvent =
  | { type: "card"; card: Card }
  | { type: "token"; text: string }
  | { type: "done"; quote?: Quote; blocked?: string; error?: string };

/** Calls /api/chat and hands over each newline-delimited JSON event as it arrives. */
export async function streamChat(
  body: { messages: { role: "user" | "assistant"; content: string }[]; quote?: Quote; lang?: Lang; sessionId?: string },
  signal: AbortSignal,
  onEvent: (e: StreamEvent) => void,
): Promise<void> {
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok || !res.body) {
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      onEvent({ type: "token", text: data.reply ?? getDict(body.lang ?? "en").busy });
      onEvent({ type: "done", error: data.error ?? "llm_error" });
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let finished = false;
    const handle = (line: string) => {
      if (!line.trim()) return;
      const ev = JSON.parse(line) as StreamEvent;
      if (ev.type === "done") finished = true;
      onEvent(ev);
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      lines.forEach(handle);
    }
    handle(buf);
    if (!finished) onEvent({ type: "done", error: "llm_error" });
  } catch (e) {
    if (signal.aborted) return;
    void e;
    onEvent({ type: "token", text: getDict(body.lang ?? "en").busy });
    onEvent({ type: "done", error: "llm_error" });
  }
}

export async function postJson<T>(url: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}
