import type { CityTier, FixedId, Group, Tier } from "./types";

// ALL PRICES ARE SAMPLE DATA for a student project. Not a Livspace rate card.
// Base prices are for a 2BHK of about 850 sqft in a metro, before GST.

export const GST_RATE = 0.18;
export const ROUND_TO = 500;

export const BHK_FACTOR = { 1: 0.65, 2: 1.0, 3: 1.45 } as const;
export const REFERENCE_AREA = { 1: 550, 2: 850, 3: 1200 } as const;
export const AREA_FACTOR_MIN = 0.8;
export const AREA_FACTOR_MAX = 1.25;
export const CITY_FACTOR: Record<CityTier, number> = { metro: 1.0, tier2: 0.9, tier3: 0.85 };

const METRO = [
  "mumbai", "navi mumbai", "thane", "delhi", "new delhi", "gurgaon", "gurugram",
  "noida", "bengaluru", "bangalore", "pune", "hyderabad", "chennai", "kolkata",
];
const TIER2 = [
  "nagpur", "indore", "jaipur", "lucknow", "bhopal", "ahmedabad", "surat", "vadodara",
  "nashik", "chandigarh", "kochi", "coimbatore", "patna", "visakhapatnam", "raipur",
];

export function cityTier(city: string): CityTier {
  const c = city.trim().toLowerCase();
  if (METRO.includes(c)) return "metro";
  if (TIER2.includes(c)) return "tier2";
  return "tier3";
}

export interface RateOption {
  label: string;
  base: number;
  includes: string[];
  excludes: string[];
  why: string;
}

export const GROUP_TITLE: Record<Group, string> = {
  kitchen: "Kitchen",
  wardrobes: "Wardrobes",
  tvUnit: "TV unit",
  falseCeiling: "False ceiling and lighting",
};

export const RATE_CARD: Record<Group, Record<Tier, RateOption>> = {
  kitchen: {
    premium: {
      label: "Premium modular kitchen",
      base: 190000,
      includes: ["Acrylic-finish cabinets, base and wall units", "Soft-close hinges and channels", "Quartz countertop", "Tall pantry unit"],
      excludes: ["Appliances (hob, chimney, fridge)", "Wall tiles and plumbing changes"],
      why: "Acrylic finish and a quartz top cost more than laminate and granite. You get the longest-lasting surfaces and a pantry unit.",
    },
    standard: {
      label: "Standard modular kitchen",
      base: 140000,
      includes: ["Laminate-finish cabinets, base and wall units", "Soft-close hinges", "Granite countertop"],
      excludes: ["Appliances (hob, chimney, fridge)", "Wall tiles and plumbing changes", "Tall pantry unit"],
      why: "Laminate on moisture-resistant board with a granite top is the most common middle choice for a first home.",
    },
    lean: {
      label: "Lean modular kitchen",
      base: 100000,
      includes: ["Laminate-finish base units and fewer wall units", "Standard hinges", "Granite countertop"],
      excludes: ["Appliances (hob, chimney, fridge)", "Wall tiles and plumbing changes", "Soft-close fittings", "Tall pantry unit"],
      why: "Fewer wall units and basic fittings bring the price down while keeping a usable, full kitchen.",
    },
  },
  wardrobes: {
    premium: {
      label: "Premium wardrobes",
      base: 150000,
      includes: ["Floor-to-ceiling sliding wardrobes", "Soft-close drawers and loft", "Acrylic or veneer shutters"],
      excludes: ["Dresser mirror unit", "Loose furniture"],
      why: "Full-height sliding doors with premium shutters and soft-close fittings use more material and finishing time.",
    },
    standard: {
      label: "Standard wardrobes",
      base: 110000,
      includes: ["Hinged laminate wardrobes", "Drawers and loft", "Soft-close hinges"],
      excludes: ["Sliding doors", "Dresser mirror unit", "Loose furniture"],
      why: "Hinged laminate wardrobes give good storage at a fair price and are easy to repair later.",
    },
    lean: {
      label: "Lean wardrobes",
      base: 80000,
      includes: ["Hinged laminate wardrobes", "Shelves and one drawer set"],
      excludes: ["Loft", "Soft-close fittings", "Dresser mirror unit", "Loose furniture"],
      why: "Simpler inside fittings and no loft keep the price lowest while still giving you a proper closet.",
    },
  },
  tvUnit: {
    premium: {
      label: "Premium TV unit with panel",
      base: 55000,
      includes: ["Wall-hung unit with back panel", "Concealed wiring channel", "Closed and open storage"],
      excludes: ["TV and sound system", "Wall paint"],
      why: "A full back panel with hidden wiring needs more board, finishing and site work.",
    },
    standard: {
      label: "Standard TV unit",
      base: 40000,
      includes: ["Wall-hung laminate unit", "Open shelves and two drawers"],
      excludes: ["Back panel", "TV and sound system"],
      why: "A simple wall-hung unit with drawers covers most needs for the living room.",
    },
    lean: {
      label: "Lean TV unit",
      base: 28000,
      includes: ["Low floor-standing laminate unit", "Open shelf"],
      excludes: ["Drawers", "Back panel", "TV and sound system"],
      why: "A low, simple unit uses the least material and is the quickest to fit.",
    },
  },
  falseCeiling: {
    premium: {
      label: "Premium false ceiling and lighting",
      base: 70000,
      includes: ["Gypsum ceiling in living room and bedrooms", "Cove lighting", "Spot lights"],
      excludes: ["Decorative fixtures and chandeliers", "Fans"],
      why: "Cove and spot lighting across several rooms adds both gypsum work and electrical points.",
    },
    standard: {
      label: "Standard false ceiling and lighting",
      base: 50000,
      includes: ["Gypsum ceiling in living room", "Spot lights"],
      excludes: ["Bedroom ceilings", "Cove lighting", "Decorative fixtures and chandeliers"],
      why: "A ceiling in the living room only gives the main visual lift at a moderate cost.",
    },
    lean: {
      label: "Lean false ceiling and lighting",
      base: 35000,
      includes: ["Peripheral gypsum border in living room", "Spot lights"],
      excludes: ["Full-room ceiling", "Cove lighting", "Decorative fixtures and chandeliers"],
      why: "A border ceiling with a few lights is the lightest version and the lowest cost.",
    },
  },
};

export interface FixedItem {
  label: string;
  base: number;
  includes: string[];
  excludes: string[];
  why: string;
  status: "locked" | "partly";
}

export const FIXED: Record<FixedId, FixedItem> = {
  civil: {
    label: "Civil and electrical work",
    base: 60000,
    status: "partly",
    includes: ["Electrical points for the items in your scope", "Minor plaster and putty repairs", "Plumbing connection for the kitchen sink"],
    excludes: ["Wall demolition or rebuilding", "Waterproofing", "Full house rewiring"],
    why: "This is the one line that can change, because it depends on what is behind your walls. Walls that differ from the plan or hidden damage are the two named reasons.",
  },
  installation: {
    label: "Installation and site management",
    base: 50000,
    status: "locked",
    includes: ["Delivery and fitting of all items", "A site supervisor", "Daily clean-up and final handover clean"],
    excludes: ["Society fees and lift charges", "Deep cleaning after painting"],
    why: "Someone has to fit, supervise and hand over the work. This is a fixed amount for every project.",
  },
};

export const BOOKING = {
  amount: 25000,
  refundWindowHours: 48,
};
