// Tidies a model reply before the customer sees it. Small reasoning models sometimes write their own
// thinking into the reply ("User hasn't responded yet."), repeat themselves, or ask several questions at once.
// This removes those parts. It never adds facts, so it cannot create a number or a promise.

const WORD_CAP = 80;
const DETAIL_CAP = 150;

/** The customer asked for an explanation, so a longer reply is fine. */
export const ASKED_DETAIL = /\b(why|explain|details?|not included|includes?|included|breakdown|list)\b|क्यों|समझा|विवरण|डिटेल/i;

/** Sentences that talk about the conversation instead of talking to the customer. */
const META =
  /\b(the user|user (hasn'?t|has not|is|has|said|wants|asked|didn'?t)|let me (think|check|see)|i should (ask|wait|call|check)|i need to (ask|call|check|figure|decide)|i('m| am) (waiting|ready)\b|waiting for the|my instructions|system prompt)\b/i;

// A question is a sentence ending in "?", or a direct request to the customer. "What I can do is..." is not one.
const REQUEST = /^(please |kindly )?(let me know|tell me|share|provide)\b|^(could|can|would) you\b/i;
const isQuestion = (s: string) => /\?\s*$/.test(s) || REQUEST.test(s);

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const key = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2));

function similar(a: Set<string>, b: Set<string>): boolean {
  // Short lines (list items, "Kitchen ₹1,83,500") are never repeats of each other; only compare real sentences.
  if (a.size < 5 || b.size < 5) return false;
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return both / (a.size + b.size - both) >= 0.7;
}

export interface Cleaned {
  text: string;
  /** More than half of the words were the model talking to itself, so the reply should be retried. */
  mostlyLeak: boolean;
  changed: boolean;
}

export function cleanReply(raw: string, opts: { detail?: boolean } = {}): Cleaned {
  // "...?We'll need" -> "...? We'll need"; runs of spaces collapse; line breaks stay.
  const spaced = raw.replace(/([A-Za-z0-9)\u2019'"])([.?!])(?=[A-Z])/g, "$1$2 ").replace(/[ \t]+/g, " ").trim();

  // Sentences, each remembering its line, so a list or paragraph layout survives.
  const items: { text: string; line: number }[] = [];
  spaced.split("\n").forEach((lineText, line) => {
    const parts = lineText.split(/(?<=[.?!।])\s+/).map((x) => x.trim()).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      // A bare list marker ("1.") belongs to the sentence after it.
      if (/^(\d{1,2}[.)]|[-•*])$/.test(parts[i]) && i + 1 < parts.length) parts[i + 1] = `${parts[i]} ${parts[i + 1]}`;
      else items.push({ text: parts[i], line });
    }
  });

  const kept: { text: string; line: number }[] = [];
  const keys: Set<string>[] = [];
  let questions = 0;
  let leakWords = 0;
  let removed = false;
  for (const it of items) {
    if (META.test(it.text.replace(/[\u2018\u2019]/g, "'"))) {
      leakWords += words(it.text);
      removed = true;
      continue;
    }
    const k = key(it.text);
    if (keys.some((x) => similar(x, k))) {
      removed = true; // says the same thing again
      continue;
    }
    if (isQuestion(it.text)) {
      if (questions >= 1) {
        removed = true; // one question at a time
        continue;
      }
      questions++;
    }
    kept.push(it);
    keys.push(k);
  }

  // Length: stop at a sentence boundary under the cap.
  const cap = opts.detail ? DETAIL_CAP : WORD_CAP;
  const out: typeof kept = [];
  let n = 0;
  for (const it of kept) {
    const w = words(it.text);
    if (out.length && n + w > cap) {
      removed = true;
      break;
    }
    out.push(it);
    n += w;
  }

  // Nothing removed: hand back the reply as it was (only the spacing fix), layout intact.
  let text = spaced;
  if (removed) {
    const lines: string[] = [];
    out.forEach((it, i) => {
      if (i > 0 && out[i - 1].line === it.line) lines[lines.length - 1] += ` ${it.text}`;
      else lines.push(it.text);
    });
    text = lines.join("\n").trim();
  }
  const total = words(spaced);
  return { text, mostlyLeak: total > 0 && leakWords / total > 0.5, changed: text !== raw.trim() };
}

/** Used only when the model's reply is unusable twice: ask for the basics, which is always safe. */
export function formatFallback(hindi: boolean): string {
  return hindi
    ? "आपका घर किस शहर में है, और यह 1, 2 या 3 BHK है? मोटा-मोटा एरिया (sq ft) भी बता दें तो और अच्छा।"
    : "Which city is your home in, and is it a 1, 2 or 3 BHK? A rough area in sq ft helps too.";
}
