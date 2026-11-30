// Central Maxima deck content + asset pointers.
// Asset pointers resolve to CDN URLs; the two cinematic images are regular imports.
import centralMaximaLogo from "@/assets/central-maxima-logo.asset.json";
import skylineOpening from "@/assets/skyline-opening.asset.json";
import channelPartners from "@/assets/channel-partners.asset.json";
import salesOffice from "@/assets/sales-office.asset.json";
import handshake from "@/assets/partnership-handshake.asset.json";
import regionMap from "@/assets/central-maxima-map.asset.json";
import heroSunset from "@/assets/hero-sunset.asset.json";
import towerDay from "@/assets/tower-day.asset.json";
import aerial from "@/assets/aerial.asset.json";
import duskCity from "@/assets/dusk-city.asset.json";
import retail from "@/assets/retail.asset.json";
import gym from "@/assets/gym.asset.json";
import kidsPlay from "@/assets/kids-play.asset.json";
import tableTennis from "@/assets/table-tennis.asset.json";
import skylineLogo from "@/assets/skyline-logo-v2.asset.json";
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
  centralMaximaLogo: centralMaximaLogo.url,
  skylineOpening: skylineOpening.url,
  channelPartners: channelPartners.url,
  salesOffice: salesOffice.url,
  handshake: handshake.url,
  regionMap: regionMap.url,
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
  "Skyline Presents",
  "Central Maxima",
  "One Address. Multiple Possibilities.",
  "At the Shil–Thane Crossroads",
  "Everyday Destinations",
  "Room for the Way You Live",
  "1BHK Floor Plans",
  "2BHK Floor Plans",
  "A Better Rhythm to Everyday Life",
  "A Place for Business to Be Seen",
  "Maximum Growth",
  "Developer Discussion · Unit Pricing",
  "Sales Strategy · Price Steps",
  "Marketing & Channel Partners",
  "Team Deployment",
  "Requirements & Site Support",
  "Proposed Roles & Responsibilities",
  "Gallery",
  "Make Your Next Move Central",
];

export const UNIT_CONFIG = {
  "1 RK": { areasSqFt: [244], developmentChargeLakhs: 3 },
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
  { label: "Units 1–35", rate: 9_000, period: "Jan – Apr 2027" },
  { label: "Units 36–70", rate: 9_500, period: "May – Jul 2027" },
  { label: "Units 71–105", rate: 10_000, period: "Aug – Sep 2027" },
  { label: "Units 106–140", rate: 10_500, period: "Oct – Nov 2027" },
  { label: "Units 141–175", rate: 11_000, period: "Dec 2027 – Jan 2028" },
] as const;

export const INITIAL_TEAM_ROLES = [
  { role: "Site Head", count: 1 },
  { role: "Sourcing Manager", count: 1 },
  { role: "Closing Manager", count: 1 },
  { role: "Telecallers", count: 2 },
] as const;

export const COMMON_TEAM_ROLES = [
  { role: "Management", count: 1 },
  { role: "CRM Manager", count: 1 },
  { role: "Bank Loan Person", count: 1 },
] as const;

export const TEAM_ROLES_AFTER_36 = [
  { role: "Site Head", count: 1, salary: 50_000 },
  { role: "Sourcing Managers", count: 2, salary: 30_000 },
  { role: "Closing Managers", count: 2, salary: 35_000 },
  { role: "Telecallers", count: 3, salary: 25_000 },
] as const;

export const MARKETING_CHANNELS = [
  "Digital campaigns, including Meta",
  "Property portals such as 99acres.com",
  "Channel partners for sales reach",
  "Offline visibility — hoardings and kiosks",
  "Marketing materials — brochure, opdoc and flyers",
] as const;

export const SITE_SUPPORT_ITEMS = [
  "CRM tool, laptops, printer and stationery",
  "Hospitality for channel partners and clients",
  "Walkthrough videos and creatives",
  "Hoardings and kiosks",
  "Coffee table, brochure and opdoc",
] as const;

export const SKYLINE_PROPOSED_ROLES = [
  "Sales, marketing and channel partner coordination",
  "Deploy the phased sales team, CRM and loan support",
  "Run the experience centre, walkthroughs and client hospitality",
] as const;

export const DEVELOPER_ALIGNMENT_ITEMS = [
  "Confirm approved pricing, timeline and brokerage plan",
  "Align marketing spend — digital and offline arrangements to be discussed",
  "Provide hoardings, kiosks, creatives, videos and site office support",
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

export const NEARBY_DESTINATIONS = [
  { category: "Shopping", name: "Reliance SMART Bazaar", area: "Shilphata Road · near Fire Brigade Shil", source: "https://stores.reliancesmartbazaar.com/reliance-smart-bazaar-hypermarket-shilphata-thane-329014/Home" },
  { category: "Education", name: "Pawar Public School", area: "Casa Rio · Palava · Kalyan–Shilphata Road", source: "https://exa.ai/library/place/x2l1d4c3msd" },
  { category: "Education", name: "Rizvi Convent School", area: "Shilphata–Mahape Road", source: "https://exa.ai/library/places?ids=0jb2gspfvnq%2Cb6rty5kjkj7%2Cbvz7h7hkldn%2Cblcfkp73hn8%2Cwsm1ll1pkvt%2Cykvqvmg5jb6%2Cdhqb93096pk%2C23k78f0x5nk%2Cbvm77jyntkl%2C7bvt92cx845" },
  { category: "Healthcare", name: "Fatima Memorial Hospital", area: "Diva–Shil Road · Shilphata", source: "https://exa.ai/library/places?ids=0jb2gspfvnq%2Cb6rty5kjkj7%2Cbvz7h7hkldn%2Cblcfkp73hn8%2Cwsm1ll1pkvt%2Cykvqvmg5jb6%2Cdhqb93096pk%2C23k78f0x5nk%2Cbvm77jyntkl%2C7bvt92cx845" },
] as const;
export const METRO_SOURCE = "http://www.mmrda.maharashtra.gov.in/en/projects/transport/metro-line-12/overview";

export const SITE_MAP_URL = "https://maps.app.goo.gl/SBYgstKy4fgff282A";
export const SITE_COORDINATES = { latitude: 19.1453896, longitude: 73.0480084 } as const;
