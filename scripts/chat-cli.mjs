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
for (const text of turns) {
  messages.push({ role: "user", content: text });
  console.log(`\nYOU: ${text}`);
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages, quote }),
  });
  const data = await res.json();
  if (!res.ok && !data.reply) {
    console.log(`ERROR ${res.status}:`, data);
    break;
  }
  quote = data.quote ?? quote;
  for (const c of data.cards ?? []) {
    if (c.type === "quote" || c.type === "budget") console.log(`  [${c.type} card] total ₹${c.quote.total.toLocaleString("en-IN")}`);
    else console.log(`  [${c.type} card]`);
  }
  const tag = data.blocked ? ` (guard: ${data.blocked})` : data.error ? ` (${data.error})` : "";
  console.log(`BOT: ${data.reply}${tag}`);
  messages.push({ role: "assistant", content: data.reply });
}
