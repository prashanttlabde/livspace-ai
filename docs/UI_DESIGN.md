# UI_DESIGN.md: Clear Quote AI

Reference screenshots (my own, taken from the live Livspace site on 5 Dec 2026) go in `docs/design-reference/` so you can look at them. **Use them as a style reference only. Do not copy their logo, photos, wording or claims, and do not ship the screenshots.**

## 1. What exists today (from the screenshots)
- **Home page:** a thin top bar, a warm off-white header with a spaced-letter wordmark on the left and a dark "GET FREE QUOTE" button on the right. Below it, a full-width dark-overlay room photo, a big serif headline on the left (one phrase in italics), a small sentence under it, and on the right a white card with a 2-step lead form (name, phone, city, "NEXT").
- **Chat widget, bottom-right corner:** already exists (third-party chat tool), small and easy to miss. Dark charcoal header with a round avatar, "Online · Here to help", refresh and collapse icons. Warm off-white body. White bot bubbles with a small bot avatar, timestamps, pill-shaped option buttons, a dark charcoal bubble for the user's reply, a pill text input with a send arrow, and a small footer line.
- **Today's chat flow:** welcome, then "How can we help you today?" with three buttons (Get Free Quote, Talk to Designer, Ongoing Project Query). "Get Free Quote" starts by asking for the first name, i.e. it collects lead details; the actual quote comes later.

## 2. How Clear Quote AI fits in (changed: an "ask bar" on the page, not the corner chat)
The corner chat is small and easy to miss. So the assistant is **not a corner widget**. It is a ChatGPT / Gemini-style **ask bar in the middle of the home page**, right under the headline, where the lead form used to be. Customers type their question or situation and the page turns into a chat.

**Three surfaces, one conversation**
1. **Ask bar (hero).** A large rounded input with a send button and a few conversation-starter chips. This is the first thing a visitor sees and uses.
2. **Chat canvas.** When the customer sends the first message, the hero collapses upward and a centred chat column appears (max width about 760px) with the messages, rich cards, and the same ask bar fixed at the bottom. "New chat" restarts.
3. **Floating launcher (small, bottom-right).** Shown only if the customer scrolls away from the chat; it scrolls back to it and shows an unread dot. It replaces the old corner chat; the old widget is not used in the demo.

**Why this is better:** the question is already open on the page, so there is nothing to find and click first. Today's corner chat starts with "Get Free Quote" and asks for the first name; here the customer states their situation in their own words, gets a quote first, and details are asked only at hand-off.

**Conversation starters (chips under the ask bar; each fills and sends a message)**
- "Get a quote for my 2BHK"
- "My budget is ₹5 lakh, what fits?"
- "Why do quotes go up later?"
- "Talk to a designer" (demo: shows a note and logs the event)
The existing "Ongoing Project Query" is not part of this demo.

In the demo no personal details are collected.
## 3. Design tokens (estimated from the screenshots; adjust by eye)
```
--bg:            #F7F5F0   warm off-white (header, chat body)
--surface:       #FFFFFF   cards, bot bubbles
--ink:           #2B2622   main text, dark buttons, chat header, user bubble
--muted:         #6F6860   secondary text
--line:          #DAD4CA   borders, pill buttons
--field:         #F1EEE9   input background
--accent:        #B5694D   terracotta, links, progress ring, highlights
--accent-soft:   #F3E4DC
--ok:            #4DA37A   "online" dot
--warn-soft:     #FBF0DC   could-change band
```
- Fonts (free, via `next/font/google`): **Noto Serif** for headings (headline, card titles, totals), **Inter** for body and chat.
- Radius: cards 12px, buttons 6px, pill option buttons 999px, chat panel 28px.
- Buttons: dark filled, uppercase, letter-spaced (`tracking-wider`, 13 to 14px, semibold). Option buttons: pill, 1px `--line` border, `--bg` fill, muted text; hover darkens the border.
- Shadows: one soft shadow on the chat panel; none elsewhere.
- Motion: gentle only; respect `prefers-reduced-motion`.

## 4. Chat surfaces spec
**Ask bar (hero)**
- Width up to 720px, centred under the headline; white, radius 16px, soft shadow, 1px `--line` border; focus ring in `--accent`.
- Multi-line text area that grows to 4 lines; placeholder: "Tell me about your home, e.g. 2BHK in Nagpur, budget ₹5 lakh…"; round dark send button on the right (disabled while empty). Enter sends, Shift+Enter adds a line.
- Under the bar: a small muted line, "Sample prices for a student project. Never offers discounts."
- Chips below, pill style (see section 3).

**Chat canvas**
- Centred column, `--bg` page background. Bot messages: no bubble, plain text with a small round avatar on the left (like ChatGPT); user messages: dark `--ink` rounded bubble on the right. Cards (section 5) sit in the bot column at full width.
- **Streaming:** bot text appears word by word. Cards appear when the quote engine returns, before the explanation text.
- A thin "Thinking…" dots indicator while waiting.
- Message actions on the bot's last message: "Copy", "Regenerate" (optional, P2).
- Fixed ask bar at the bottom with the same style; above it, the context chips change with the stage (e.g. after a quote: "Fit to my budget", "Why this price?", "Download PDF", "Share on WhatsApp").
- Header stays: wordmark left, "NEW CHAT" button right (replaces the dark "TRY CLEAR QUOTE" button once a chat has started).
- The chat sits in the page flow below the hook (it does not cover the page) and scrolls inside its own area; the page itself does not jump.

**Floating launcher**
- 56px dark round button bottom-right with the avatar and an unread dot; appears only when the chat canvas is out of view. Click scrolls to the canvas and focuses the input.

**Mobile (under 640px): inline, not full-screen**
- The page stays a normal scrolling page. Order from the top: header, the hook (short headline and sub-line, kept to about 4 lines), the **ask bar directly below the hook**, the chips, then the rest of the page.
- The chat does **not** take over the whole screen. When the customer sends the first message, the hook shrinks to a one-line headline, and the chat opens **inline right below it**, in a card that is about 70% of the screen height (`70dvh`), with its own inner scroll. The ask bar becomes the fixed bottom row of that card.
- The page behind it still scrolls: the customer can scroll up to the header or down to the sections below, and scroll back to the chat. No back arrow is needed; "New chat" sits in the card's top-right corner.
- When the keyboard opens, only the chat card resizes (use `dvh` units and `visualViewport`); the header and hook do not jump.
- The floating launcher (bottom-right) appears if the chat card scrolls out of view, and brings it back.
- On desktop the same behaviour applies in a wider column (about 760px), so mobile and desktop work the same way.

## 5. Rich messages inside the chat (new)
**Quote card** (white card inside a bot bubble, full bubble width)
- Small muted line: "2BHK · Nagpur · sample quote".
- Total in Noto Serif, large: **₹6,23,000**, with "all-in, incl. GST and installation".
- A two-part bar: locked (`--ink`) and could-change (`--accent`). Under it: "Locked ₹5,93,000" and "Could change up to ₹30,000, for 2 named reasons". Tapping "for 2 named reasons" expands the two reasons.
- Item rows: name, selected option in muted text, price, chevron; tap opens the **item sheet**.
- Buttons under the card (pills): "Fit to my budget", "Why this price?", "Download PDF", "Share on WhatsApp".

**Item sheet** (slides up inside the panel): Includes, Not included, Why this price, a "Close" button.

**Budget panel** (card in the chat): stepper (− ₹5,50,000 +), progress bar (accent when over, ink when within), "₹73,000 over your budget" or "Within budget, ₹20,000 to spare", the suggested changes as rows ("Kitchen: premium to standard, saves ₹33,000"), buttons "Apply these changes" and "Back to original quote". The original total stays visible.

**Share row:** "Download PDF", "Share on WhatsApp", "Copy link".

**Booking terms card:** booking amount ₹25,000 adjusted in the price, 48-hour refund window, labelled "sample terms".

**Errors:** if the AI is busy, show "I'm a bit busy. You can still use the buttons below." and keep the option buttons working.

## 6. Home page spec (demo site)
- Top bar: thin dark strip, then header on `--bg`. Left: our own text wordmark "CLEAR QUOTE" in spaced letters with a small line under it, "student concept for a home-interiors brand". Right: dark button "TALK TO A DESIGNER" (demo note).
- Hero: full-width area with a dark overlay. Use a free-licence photo (for example Unsplash, credit in the footer) or a plain dark gradient. **Do not use Livspace photos.**
- Headline (serif, white, one italic phrase): "Know your final number *before you book*". Sub-line: "Ask anything about your home interiors quote. Build one in minutes, fit it to your budget, and share it with your family."
- **Ask bar and chips** (section 4) sit directly under the sub-line, centred or left-aligned with the headline. The old right-hand lead-form card is gone.
- Three small trust chips under the bar (ours, not Livspace's): "All-in price", "Fits your budget", "PDF + WhatsApp".
- Footer: "Sample data for a student project. Not affiliated with or endorsed by Livspace." plus image credit.
- Below the fold (optional, simple): "How it works" (3 steps), "What's locked and what could change" (the two reasons), "Our one promise" ("The assistant never offers a discount; it fits the scope to your budget instead").
## 7. Share page `/q/[shareId]` and PDF
- Same tokens. Share page: header, quote card, item list, booking terms, "Download PDF" and "Share on WhatsApp", sample-data banner.
- PDF (A4): wordmark, "Sample quote", total, locked and could-change, item table, what is included and not, could-change reasons, booking terms, footer "Sample prices for a student project. Not a Livspace quote." Fonts embedded (Noto Sans) so ₹ and Hindi render.

## 8. Accessibility and responsive
- Contrast: body text at least 4.5:1; `--muted` on `--bg` must pass, darken if not.
- All buttons keyboard-focusable with a visible focus ring (`--accent`).
- The chat panel has `role="dialog"` and a labelled close button; messages use `aria-live="polite"`.
- Test at 360px, 768px and 1440px wide.

## 9. Branding rule
This is a student concept for a case study. It must **not** be mistaken for the real Livspace site: no Livspace logo or wordmark, no Livspace photos or marketing claims ("lifetime warranty", "1,00,000+ homes", ratings), and a visible "not affiliated" line. Mimic the *feel* (warm neutrals, serif headline, pill chat), not the content.
