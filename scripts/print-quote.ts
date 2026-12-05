import { buildQuote, fitToBudget } from "../lib/engine";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

const q = buildQuote({ city: "Nagpur", bhk: 2, carpetAreaSqft: 850 });
console.log("\n2BHK, Nagpur, 850 sqft (sample prices)\n");
for (const l of q.lines) console.log(`  ${l.label.padEnd(58)} ${inr(l.price).padStart(10)}  ${l.status}`);
console.log(`\n  TOTAL (all-in, incl. GST and installation): ${inr(q.total)}`);
console.log(`  Locked: ${inr(q.locked)}   Could change up to: ${inr(q.couldChange.max)}`);
for (const r of q.couldChange.reasons) console.log(`    - ${r.name}: up to ${inr(r.max)}`);

const budget = 450000;
const f = fitToBudget(q, budget);
console.log(`\nFit to ${inr(budget)}: new total ${inr(f.total)} (was ${inr(f.originalTotal!)})`);
for (const c of f.changes ?? []) console.log(`  ${c.group}: ${c.from} -> ${c.to}, saves ${inr(c.saves)}`);
console.log(f.fit!.overBy ? `  Still ${inr(f.fit!.overBy)} over budget.` : `  Within budget, ${inr(f.fit!.spareBy)} to spare.`);
console.log("");
