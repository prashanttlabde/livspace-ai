# PRD: Clear Quote AI (Livspace PM intern case)

**See also:** `UI_DESIGN.md` (look, widget and page specs) · **Author:** Prashant T. Labade · **Date:** 5 Dec 2026 · **Status:** v1, prototype scope

## 1. Problem
Livspace gets about 1,000 first quotes a month; about 20% book within 30 days; the average quote is ₹6 lakh. We want more of them to book, with **no discounts, cashback or lower booking amount**.

Real survey responses (7 people from my network, 6 within the last 2 years) and public comments suggest why people stall: they arrive with a number in mind that is far below the quote (6 of 6), they worry the final bill will grow (4 of 6), and some take the quote to a local carpenter (3 of 6). One said: "My budget gave me reality check so I went to local carpenters." Small, informal sample; raw notes are in the appendix.

**Problem statement:** Research-minded first-home buyers arrive with a number in mind well below the quote, and can't fit the scope to it or be sure the final bill won't grow. So they leave to check with family, YouTube and a local carpenter, and many never come back.

## 2. Users
- **Primary:** first-home buyers, 1 to 2BHK, ₹4 to 8L budget, deciding with spouse or parents, comparing against local carpenters. Often in tier-2/3 cities. English or Hindi.
- **Secondary:** family members who see the quote without the designer, and Livspace designers who get a better-informed customer.

## 3. Goals and non-goals
**Goals**
1. Customers can get a clear all-in quote, any hour, in a few minutes.
2. They can see what is locked and what could change, and why.
3. They can fit the scope to their budget without any discount.
4. They can share the quote with family as a PDF or on WhatsApp.
5. Raise first-quote to booking conversion from 20% toward 25% (north star, measured in a real rollout, not in this prototype).

**Non-goals (prototype)**
- Real Livspace prices, real BOQs, real payments or real bookings.
- Login, accounts, designer dashboards.
- Measuring rooms from photos (a direction, not built).
- Any discount, cashback or booking-amount change.

## 4. Solution
A 24/7 AI chat assistant on the Livspace home page, as an ask bar in the middle of the page. A chat already exists today in the bottom-right corner but is easy to miss. That chat's "Get Free Quote" path asks for the customer's name first and the quote comes later; here the customer gets a quote first and details are asked only at hand-off. It collects the home details, builds an all-in quote through a deterministic quote engine, explains every item, fits the quote to a budget, produces a PDF and a WhatsApp share link, shows booking terms, and hands over to a designer. The LLM talks and explains; the engine does all numbers.

## 5. Functional requirements
Priority: **P1** = must be in the prototype, **P2** = next, **P3** = later.

| ID | Requirement | Pri |
|---|---|---|
| F1 | A ChatGPT/Gemini-style ask bar in the middle of the home page, under the headline; the first message turns the page into a chat; on mobile the ask bar sits just below the hook and the chat opens inline below it, not full-screen | P1 |
| F1a | Conversation-starter chips under the ask bar (get a quote, fit a budget, why quotes go up, talk to a designer) | P1 |
| F1b | Streaming replies, "New chat", and a small floating launcher when the chat is out of view | P1 |
| F2 | Assistant asks city, BHK, area, rooms in scope, budget, one question at a time | P1 |
| F3 | All-in quote card: total incl. GST and installation, itemised | P1 |
| F4 | Locked amount vs could-change ceiling, with named reasons | P1 |
| F5 | Tap an item (or ask) to see what's included, not included, and why this price | P1 |
| F6 | Budget-fit: set a budget, get suggested scope/material changes, see original vs new total, reset | P1 |
| F7 | Download quote as PDF | P1 |
| F8 | Share on WhatsApp (link with summary) and copy link; read-only share page | P1 |
| F9 | Booking terms in plain words, labelled sample | P1 |
| F10 | Hand-off button to "talk to a designer" (logs an event; no real contact) | P1 |
| F11 | Quick-reply chips that work without the LLM | P1 |
| F12 | English and Hindi | P2 |
| F13 | Event logging and a small metrics page | P2 |
| F14 | Quote comparison: compare another vendor's quote item by item | P2 |
| F15 | Quote change log (versions of the same quote) | P2 |
| F16 | "Homes like yours": first quote vs final bill for similar projects | P3 (needs real data) |
| F17 | Measure rooms from photos or floor plan | P3 (moonshot) |

## 6. Rules and guardrails
- G1: The assistant never offers or promises a discount, cashback or lower booking amount. It refuses and offers budget-fit or a designer instead.
- G2: Every rupee amount in a reply must come from that turn's tool results; otherwise the reply is blocked and replaced.
- G3: Sample data is labelled in the UI, PDF and share page.
- G4: No personal data collected; random session IDs only.
- G5: If unsure, the assistant says so and offers a designer.
- G6: If the LLM is down or rate-limited, the chips still work.

## 7. Success metrics
**North star:** first-quote to booking conversion within 30 days (baseline 20%, target 25%) for customers who got the assistant vs a random control group.

**Leading:** % of quote-stage customers who open the assistant; chats that reach a quote; % that set a budget; % that end at or under budget; PDFs and WhatsApp shares per quote; hand-offs to a designer; median days from quote to booking.

**Trust:** quote-to-final variance (% of projects ending inside the shown band); answer accuracy (share of sampled replies matching the engine).

**Guardrails:** refund requests in the refund window; average booked value (budget-fit must not shrink scope for people who didn't ask); discount promises (target zero); latency, cost per chat, rate-limit errors; complaints mentioning "hidden cost".

**Prototype check (this assignment):** the 25-chat test passes G1 and G2; the full flow works on a public link; and 2 to 3 survey respondents are asked to try it and their reaction is recorded.

**Test design for a real rollout:** randomly show the assistant to half of new first quotes for 4 to 6 weeks; compare conversion and time to book; review a sample of chats weekly. Do not compare opted-in users with others (selection bias).

## 8. User flow
1. Visit home page, see "Get a Clear Quote in 5 minutes"; type into the ask bar or tap a starter chip.
2. Chat: city, home type, rooms, budget.
3. Quote card appears: total, locked, could-change.
4. Ask "why is the kitchen ₹X?" or tap a line.
5. Say "my budget is ₹Y": assistant proposes changes; total updates; original stays visible.
6. Download PDF or share on WhatsApp.
7. See booking terms; tap "talk to a designer".

## 9. Key data and events
Entities: `Quote` (inputs, lines, total, locked, couldChange, changes) and `Event` (session, type, meta). Events: chat_opened, entry_chip_clicked, quote_created, item_explained, budget_set, budget_fit_applied, pdf_downloaded, whatsapp_shared, share_page_opened, booking_terms_viewed, designer_handoff_clicked, guard_blocked, llm_error, language_hindi.

## 10. Risks and open questions
| Risk | Response |
|---|---|
| LLM states a wrong price | Engine-only numbers + number check (G2) + 25-chat test |
| Customers read the could-change ceiling as a promise | Plain wording; real version must honour the band and track variance |
| Free-tier limits or model changes | Chips work without the LLM; model name in an env var |
| Budget-fit shrinks scope people wanted | Show original vs new, easy reset, never automatic |
| Sample prices look real | Labels in UI, PDF and share page |
| Only 7 survey responses | State it; ask respondents to try the prototype |

**Open questions:** (1) real rate card and could-change rules from Livspace; (2) real refund terms; (3) whether designers can see the chat history; (4) language coverage beyond Hindi.

## 11. Rollout phases
Prototype phases 0 to 9 (see `implementation.md`), then F14 and F15, then F16 and F17 with real data.
