// Central Maxima deck content + asset pointers.
// Asset pointers resolve to CDN URLs; the two cinematic images are regular imports.
import heroSunset from "@/assets/hero-sunset.asset.json";
import towerDay from "@/assets/tower-day.asset.json";
import aerial from "@/assets/aerial.asset.json";
import duskCity from "@/assets/dusk-city.asset.json";
import retail from "@/assets/retail.asset.json";
import gym from "@/assets/gym.asset.json";
import kidsPlay from "@/assets/kids-play.asset.json";
import tableTennis from "@/assets/table-tennis.asset.json";
import skylineLogo from "@/assets/skyline-logo.asset.json";
import interiorIso1 from "@/assets/interior-iso-1.asset.json";
import interiorIso2 from "@/assets/interior-iso-2.asset.json";
import interiorIso3 from "@/assets/interior-iso-3.asset.json";
import plan1bhk1 from "@/assets/plan-1bhk-1.asset.json";
import plan1bhk2 from "@/assets/plan-1bhk-2.asset.json";
import plan2bhk1 from "@/assets/plan-2bhk-1.asset.json";
import plan2bhk2 from "@/assets/plan-2bhk-2.asset.json";
import towerBurgundy from "@/assets/tower-burgundy.asset.json";
import closingTower from "@/assets/closing-tower.png";
import towerGoldPortrait from "@/assets/tower-gold-portrait.asset.json";
import cinematicDuskHero from "@/assets/cinematic-dusk-hero.jpg";
import goldTexture from "@/assets/gold-texture.jpg";

type Pointer = { url: string; original_filename: string };

const p = (a: Pointer) => a.url;

export const IMG = {
  heroSunset: p(heroSunset),
  towerDay: p(towerDay),
  aerial: p(aerial),
  duskCity: p(duskCity),
  retail: p(retail),
  gym: p(gym),
  kidsPlay: p(kidsPlay),
  tableTennis: p(tableTennis),
  skylineLogo: p(skylineLogo),
  interiorIso1: p(interiorIso1),
  interiorIso2: p(interiorIso2),
  interiorIso3: p(interiorIso3),
  plan1bhk1: p(plan1bhk1),
  plan1bhk2: p(plan1bhk2),
  plan2bhk1: p(plan2bhk1),
  plan2bhk2: p(plan2bhk2),
  towerBurgundy: p(towerBurgundy),
  closingTower,
  towerGoldPortrait: p(towerGoldPortrait),
  cinematicDuskHero,
  goldTexture,
};

export const SLIDE_TITLES = [
  "Central Maxima",
  "One Address. Multiple Possibilities.",
  "At the Shil–Thane Crossroads",
  "Room for the Way You Live",
  "1BHK Floor Plans",
  "2BHK Floor Plans",
  "A Better Rhythm to Everyday Life",
  "A Place for Business to Be Seen",
  "Maximum Growth",
  "Developer Discussion · Unit Pricing",
  "Sales Strategy · Price Steps",
  "Marketing & Channel Partners",
  "Team & Commercial Plan",
  "Requirements & Site Support",
  "Proposed Roles & Responsibilities",
  "Gallery",
  "Make Your Next Move Central",
];

export const UNIT_CONFIG = {
  "1 BHK": { areasSqFt: [372, 428, 447], developmentChargeLakhs: 3 },
  "2 BHK": { areasSqFt: [556, 572, 581], developmentChargeLakhs: 4 },
} as const;

export type UnitType = keyof typeof UNIT_CONFIG;

export const DEFAULT_RATE_PER_SQFT = 10_000;
export const TOTAL_UNITS = 350;
export const SELL_THROUGH_TARGET_PERCENT = 70;
export const SELL_THROUGH_DEADLINE_YEARS = 3;
export const MANPOWER_COST_PERCENT = 3;

export const SALES_BATCHES = [
  { label: "Units 1–35", rate: 9_000 },
  { label: "Units 36–70", rate: 9_500 },
  { label: "Units 71–105", rate: 10_000 },
  { label: "Units 106–140", rate: 10_500 },
  { label: "Units 141–175", rate: 11_000 },
] as const;

export const INITIAL_TEAM_ROLES = [
  { role: "Site Head", count: 1 },
  { role: "Sourcing Manager", count: 1 },
  { role: "Closing Manager", count: 1 },
  { role: "Telecaller", count: 1 },
] as const;

export const TEAM_ROLES_AFTER_36 = [
  { role: "Site Head", count: 1, salary: 50_000 },
  { role: "Sourcing Managers", count: 2, salary: 30_000 },
  { role: "Closing Managers", count: 2, salary: 35_000 },
  { role: "Telecallers", count: 3, salary: 25_000 },
  { role: "CRM Manager", count: 1, salary: null },
  { role: "Bank Loan Person", count: 1, salary: null },
] as const;

export const MARKETING_CHANNELS = [
  "Digital campaigns, including Meta",
  "Property portals such as Housing.com",
  "Channel partners for sales reach",
] as const;

export const SITE_SUPPORT_ITEMS = [
  "CRM tool and laptops",
  "Printer and stationery",
  "Coffee table, brochure and “oppdoc” (term to confirm)",
  "Site pickup and drop from Diva and Dombivli",
] as const;

export const SKYLINE_PROPOSED_ROLES = [
  "Sales and marketing coordination",
  "Channel partner coordination",
  "Proposed team and on-ground execution",
] as const;

export const DEVELOPER_ALIGNMENT_ITEMS = [
  "Confirm approved pricing and brokerage plan",
  "Align marketing spend to actuals",
  "Confirm tools, materials and site support",
] as const;

export function calculateUnitQuote(
  areaSqFt: number,
  ratePerSqFt: number,
  developmentChargeLakhs: number,
) {
  const basePriceRupees = Math.round(areaSqFt * ratePerSqFt);
  const developmentChargeRupees = Math.round(developmentChargeLakhs * 100_000);
  return {
    basePriceRupees,
    developmentChargeRupees,
    totalRupees: basePriceRupees + developmentChargeRupees,
  };
}

export function calculateSellThroughUnits(totalUnits: number, targetPercent: number) {
  return Math.round((totalUnits * targetPercent) / 100);
}

export function calculateManpowerReserve(revenueRupees: number, percent: number) {
  return Math.round((revenueRupees * percent) / 100);
}

export const TRAVEL_TIMES = [
  { place: "Kalyan–Shilphata Road", minutes: 1 },
  { place: "Diva Junction", minutes: 12 },
  { place: "Mahape Business District", minutes: 18 },
  { place: "Airoli IT Parks", minutes: 22 },
];

export const HOME_FEATURES = {
  bhk1: [
    "Cross-ventilated living areas",
    "Dedicated kitchen utility space",
    "Thoughtful storage provisions",
  ],
  bhk2: [
    "Master suite with attached bath",
    "Large windows for natural light",
    "Jodi flat options available",
  ],
};

export const RETAIL_POINTS = [
  "Well-planned retail spaces designed for visibility and impact",
  "High-traffic road facing (25ft + 60ft meter road) positioning",
  "Ideal for consultants, doctors and professional services",
  "Distinguished Grade A commercial destination",
];

export const AMENITIES = [
  "Hi-Tech Gymnasium",
  "Kids Play Area",
  "Landscaped Garden",
  "Seating Area & Gazebo",
  "Jogging Track",
];

export const DISCLAIMER =
  "Disclaimer: This presentation is for informational purposes only based on the project brochure. Infrastructure details are based on current MMRDA plans. For final details, please refer to the official RERA registration and sales agreement.";
