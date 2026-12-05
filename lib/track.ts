import type { EventType, EventMeta } from "./events";

const KEY = "cq-session";

/** A random id per browser tab session. It holds no personal data. */
export function sessionId(): string {
  try {
    let id = sessionStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

/** Fire-and-forget. If it fails, nothing happens. Call from event handlers only. */
export function track(type: EventType, meta?: EventMeta): void {
  try {
    void fetch("/api/event", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId: sessionId(), type, meta }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}
