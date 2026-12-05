import type { Group, Tier } from "../engine/types";

/** Every word the customer sees. Amounts are passed in as already-formatted text (from the engine). */
export const en = {
  htmlLang: "en",
  langName: "English",

  // header, hero
  tagline: "student concept for a home-interiors brand",
  talkToDesigner: "Talk to a designer",
  newChat: "New chat",
  langToggleAria: "Choose language",
  headlineA: "Know your final number",
  headlineB: "before you book",
  sub: "Ask anything about your home interiors quote. Build one in minutes, fit it to your budget, and share it with your family.",
  placeholderHero: "Tell me about your home, e.g. 2BHK in Nagpur, budget ₹5 lakh…",
  placeholderDock: "Type your message…",
  askLabel: "Ask Clear Quote AI about your home interiors quote",
  sendAria: "Send message",
  barNote: "Sample prices for a student project. Never offers discounts.",
  trust: ["All-in price", "Fits your budget", "PDF + WhatsApp"],
  trustAria: "What you get",
  starters: [
    { id: "quote", label: "Get a quote for my 2BHK" },
    { id: "budget", label: "My budget is ₹5 lakh, what fits?" },
    { id: "whyup", label: "Why do quotes go up later?" },
    { id: "designer", label: "Talk to a designer" },
  ],

  // chat chrome
  chatRegion: "Chat with Clear Quote AI",
  chatTitle: "Clear Quote AI",
  chatStatus: "Online · sample prices only",
  thinking: "Thinking",
  launcherAria: "Back to the chat",
  launcherUnreadAria: "Back to the chat, new message",
  busy: "I'm a bit busy. You can still use the buttons below.",

  // chat flow (buttons, no LLM)
  getSampleQuote: "Get a sample quote",
  askCity: "Which city is your home in?",
  askBhk: "Which home type?",
  otherCity: "Other city",
  quoteReady: (bhk: number) => `Here is a sample quote. I assumed a typical size for a ${bhk}BHK. You can tell me your exact area in the chat.`,
  explainReady: "Here is what that line includes.",
  whyKitchen: "Why is the kitchen this price?",
  fitTo: (amount: string) => `Fit to ${amount}`,
  fitToMyBudget: "Fit to my budget",
  bookingTerms: "Booking terms",
  bookingTermsMsg: "What are the booking terms?",
  budgetPanelIntro: "Set your budget and I will suggest changes. Nothing changes until you apply them.",
  appliedMsg: "Applied. Your original total stays visible for comparison, and you can go back any time.",
  resetMsg: "Back to your original quote.",
  startAgain: "Start again",
  sorryQuote: "Sorry, I couldn't build that quote. Please try again.",
  sorryLoad: "Sorry, I couldn't load that. Please try again.",
  designerNote:
    "This is a demo, so no designer is connected and no details are collected. In a real version, this would hand your quote to a human designer.",

  // quote card
  quoteAria: "Sample quote",
  sampleQuoteWord: "sample quote",
  allIn: "all-in, incl. GST and installation",
  originalQuote: "Original quote:",
  locked: "Locked",
  couldChangeUpTo: "Could change up to",
  forWord: "for",
  namedReasons: (n: number) => `${n} named reasons`,
  upTo: "up to",
  fixedAmount: "Fixed amount",
  couldChangeSee: "Could change, see reasons",
  couldChangeSeeBelow: "Could change, see reasons below",
  showDetails: "Show details",
  whyThisPrice: "Why this price?",
  overBudgetBy: (over: string, budget: string) => `${over} over your ${budget} budget`,
  withinBudgetSpare: (budget: string, spare: string) => `Within your ${budget} budget, ${spare} to spare`,
  savesAmount: (amount: string) => `saves ${amount}`,
  backToOriginal: "Back to original quote",

  // item sheet
  includes: "Includes",
  notIncluded: "Not included",
  whyThisPriceHeading: "Why this price",
  close: "Close",
  closeAria: "Close details",
  statusLocked: "locked",
  statusPartly: "could change, for named reasons",

  // budget panel
  budgetTitle: "Fit to your budget",
  budgetNote: "Nothing changes until you tap Apply. No discounts, only scope and materials.",
  lowerAria: "Lower budget by ten thousand rupees",
  raiseAria: "Raise budget by ten thousand rupees",
  budgetInputLabel: "Your budget in rupees",
  origOver: (over: string) => `Your original quote is ${over} over this budget`,
  origWithin: (spare: string) => `Your original quote is within this budget, ${spare} to spare`,
  noChanges: "No changes needed at this budget.",
  newTotal: "New total",
  originalTotal: "Original total",
  leanestOver: (over: string) => `Even the leanest options stay ${over} over this budget. A human designer can help from here.`,
  withinSpare: (spare: string) => `Within budget, ${spare} to spare.`,
  applyChanges: "Apply these changes",
  applied: "Applied",
  barAria: (total: string, over: string | null) => (over ? `New total ${total}, ${over} over budget` : `New total ${total}, within budget`),
  leanestOverShort: (over: string) => `${over} over the budget, even with the leanest options`,
  fittedTo: (budget: string, spare: string) => `Fitted to the ${budget} budget, ${spare} to spare`,

  // share
  downloadPdf: "Download PDF",
  shareWhatsapp: "Share on WhatsApp",
  copyLink: "Copy link",
  linkCopied: "Link copied",
  creatingLink: "Creating your link…",
  sharingOff: "Sharing isn't switched on in this demo.",
  linkFailed: "Couldn't create the link. Please try again.",
  popupBlocked: "Your browser blocked the new tab.",
  openWhatsapp: "Open WhatsApp",
  linkReady: "Your quote link is ready",
  copyPrompt: "Copy this link:",

  // share page, booking
  sharedTitle: "Shared sample quote | Clear Quote AI (student concept)",
  sharedDescription: "A sample quote shared from a student project. Not a Livspace quote.",
  items: "Items",
  bookingTitle: "Booking terms (sample)",
  bookingText: (amount: string, hours: number) =>
    `Booking amount ${amount}, adjusted in your final price. ${hours}-hour refund window. These are sample terms for a student project.`,
  buildYourOwn: "Build your own",
  loadingQuote: "Loading the quote…",
  sampleBanner: "Sample prices for a student project. Not a Livspace quote.",

  // sections + footer
  howTitle: "How it works",
  steps: [
    ["Tell us about your home", "City, home type and size. One question at a time, in your own words."],
    ["Get an all-in quote", "One total with GST and installation, itemised line by line."],
    ["Fit it, share it", "Match it to your budget by changing scope or materials, then send a PDF to your family."],
  ] as [string, string][],
  lockedTitle: "What is locked, and what could change",
  lockedIntro: "Almost everything in your quote is locked. A small ceiling, about 5% of the total, can change for two named reasons only.",
  reasonOne: {
    name: "Walls differ from the plan",
    text: "If re-measuring the site shows different sizes, a few items may need small changes. You see the new figure first.",
  },
  reasonTwo: {
    name: "Hidden damage behind walls",
    text: "If seepage or faulty wiring turns up, we share photos and ask for your approval before anything is added.",
  },
  promiseTitle: "Our one promise",
  promiseText: "The assistant never offers a discount. It fits the scope to your budget instead, and tells you exactly what changed.",
  footer1: "Sample prices for a student project. Not a Livspace quote.",
  footer2: "Student concept for a case study. Not affiliated with or endorsed by Livspace.",
  footer3: "No personal details are collected in this demo.",

  // share summary (WhatsApp)
  shareSummary: (bhk: number, city: string, total: string, locked: string, max: string, url: string) =>
    [
      `Sample interior quote for a ${bhk}BHK in ${city}: ${total} all-in (${locked} locked, up to ${max} could change).`,
      `See the details: ${url}`,
      "Sample prices for a student project. Not a Livspace quote.",
    ].join("\n"),

  // tiers, groups, cities (display only; the engine keeps English ids)
  tier: { premium: "Premium", standard: "Standard", lean: "Lean" } as Record<Tier, string>,
  group: {
    kitchen: "Kitchen",
    wardrobes: "Wardrobes",
    tvUnit: "TV unit",
    falseCeiling: "False ceiling and lighting",
  } as Record<Group, string>,
  groupTier: (group: string, from: string, to: string) => `${group}: ${from} to ${to}`,
  cities: {} as Record<string, string>,

  // PDF
  pdf: {
    title: "Sample quote (student project)",
    sampleQuote: "SAMPLE QUOTE",
    items: "ITEMS",
    couldChangeHeading: "WHAT COULD CHANGE, AND WHY",
    includedHeading: "WHAT IS INCLUDED, AND WHAT IS NOT",
    bookingHeading: "BOOKING TERMS (SAMPLE)",
    notIncludedPrefix: "Not included: ",
    whyPrefix: "Why this price: ",
    summaryLine: (bhk: number, city: string, area: number) => `${bhk}BHK · ${city} · ${area} sqft`,
    lockedLine: (n: number, max: string) => `Could change up to ${max}, for ${n} named reasons`,
    pageOf: (i: number, n: number) => `${i} / ${n}`,
    originalQuote: (amount: string) => `Original quote: ${amount}`,
    itemReasonsBelow: "Could change, see reasons below",
    reasonLine: (name: string, max: string) => `${name} (up to ${max})`,
  },
};

export type Dict = typeof en;
