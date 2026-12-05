// Try the chat API from the terminal. The dev server must be running (npm run dev).
// Usage: npm run chat -- "2BHK in Nagpur, 850 sqft" "why is the kitchen this price?" "give me a discount"
const url = process.env.CHAT_URL ?? "http://localhost:3000/api/chat";
const turns = process.argv.slice(2);
if (!turns.length) {
  console.log('Usage: npm run chat -- "message 1" "message 2" ...');
  process.exit(1);
}
const messages = [];
let quote;
let data;
for (const text of turns) {
  messages.push({ role: "user", content: text });
  console.log(`\nYOU: ${text}`);
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages, quote }),
  });
  if (!res.ok) {
    console.log(`ERROR ${res.status}:`, await res.json().catch(() => ({})));
    break;
  }
  let reply = "";
  let done = {};
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  const handle = (line) => {
    if (!line.trim()) return;
    const ev = JSON.parse(line);
    if (ev.type === "card") {
      const c = ev.card;
      if (c.type === "quote" || c.type === "budget") console.log(`  [${c.type} card] total ₹${c.quote.total.toLocaleString("en-IN")}`);
      else console.log(`  [${c.type} card]`);
    } else if (ev.type === "token") reply += ev.text;
    else if (ev.type === "done") done = ev;
  };
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop();
    lines.forEach(handle);
  }
  handle(buf);
  quote = done.quote ?? quote;
  const tag = done.blocked ? ` (guard: ${done.blocked})` : done.error ? ` (${done.error})` : "";
  console.log(`BOT: ${reply.trim()}${tag}`);
  data = { reply: reply.trim() };
  messages.push({ role: "assistant", content: data.reply });
}
