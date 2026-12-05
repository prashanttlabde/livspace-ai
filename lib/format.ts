/** 623000 -> "₹6,23,000" (Indian digit grouping, no space after the symbol). */
export const inr = (n: number): string => "₹" + Math.round(n).toLocaleString("en-IN");
