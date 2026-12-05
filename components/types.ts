import type { Card } from "@/lib/llm/tools";

export type QuickAction =
  | { type: "startFlow" }
  | { type: "city"; city: string }
  | { type: "bhk"; city: string; bhk: 1 | 2 | 3 }
  | { type: "explain"; lineId: string }
  | { type: "fit"; budget: number }
  | { type: "designer" };

export interface QuickReply {
  label: string;
  action: QuickAction;
}

export interface UIMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  cards: Card[];
  streaming?: boolean;
  quick?: QuickReply[];
}
