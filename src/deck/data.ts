// Central Maxima deck content + asset pointers.
// Asset pointers resolve to CDN URLs; the two cinematic images are regular imports.
import centralMaximaLogo from "@/assets/central-maxima-logo.asset.json";
import skylineOpening from "@/assets/skyline-opening.asset.json";
import channelPartners from "@/assets/channel-partners.asset.json";
import salesOffice from "@/assets/sales-office.asset.json";
import handshake from "@/assets/partnership-handshake.asset.json";
import regionMap from "@/assets/shilphata-clean-map.asset.json";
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
  "Everyday Destinations · Full List",
  "Room for the Way You Live",
  "1BHK Floor Plans",
  "2BHK Floor Plans",
  "A Better Rhythm to Everyday Life",
  "A Place for Business to Be Seen",
  "Maximum Growth",
  "Developer Discussion · Unit Pricing",
  "Competition · Shilphata Benchmark",
  "Sales Strategy · Price Steps",
  "How We Will Build 35 Bookings",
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
  { role: "Management leadership", count: 1 },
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
  { place: "Mumbra Railway Station", km: 8.6 },
  { place: "Dombivli Railway Station", km: 11.3 },
  { place: "Navi Mumbai Intl. Airport", km: 25, approx: true },
] as { place: string; minutes?: number; km?: number; approx?: boolean }[];

export const travelValue = (t: (typeof TRAVEL_TIMES)[number]) =>
  t.minutes !== undefined ? { value: String(t.minutes), unit: "min" } : { value: `${t.approx ? "~" : ""}${t.km}`, unit: "km" };

// From "Central Maxima vs 6 Shil-Phata Competitors" (user PDF). Rival quotes are public, mostly carpet, not like-for-like.
export const COMPETITORS = [
  { name: "Haware My First Home Ph 2", price: "₹36.0L 1BHK · ₹43.55L 2BHK", possession: "Late 2030", edge: "Lowest headline price; earlier delivery" },
  { name: "Lotus Urban Hills Ph 1", price: "₹38.4L 1BHK · ₹45.0L 2BHK", possession: "Oct 2028", edge: "Cheapest 2BHK; earliest possession" },
  { name: "Arihant Avanti Palace", price: "₹39.69–66.02L", possession: "Dec 2031", edge: "Arihant brand; full clubhouse" },
  { name: "Provident Palm Vista", price: "₹43.72L+ 1BHK", possession: "Oct 2028", edge: "Puravankara trust and scale" },
  { name: "Param Virat Skyros", price: "On request", possession: "2030–Apr 2031", edge: "Larger carpet; 1/2/3 BHK mix" },
] as const;
export const OUR_EDGE = [
  "₹27.4L 1RK — the only sub-₹30L entry; widest buyer funnel",
  "581 sq ft usable 2BHK vs 450 sq ft carpet rivals",
  "Jodi flats plus road-facing retail at a Grade A node",
  "Metro Line 12 and Kalyan–Shilphata corridor upside",
] as const;
export const THEIR_EDGE = [
  "Puravankara / Arihant brand trust",
  "Possession 2028–2031 vs our indicative Dec 2032",
  "Larger carpet numbers on paper (up to 705 sq ft)",
] as const;
export const BOOKING_ENGINE = {
  monthlyTarget: 35,
  channelPartnerRange: [15, 20],
  digitalRange: [10, 15],
  followUpHours: 24,
  reviewDay: "Monday",
  pillars: [
    {
      title: "Channel partner engine",
      metric: "15–20",
      label: "CP-led bookings / month",
      points: [
        "Strong KDMC partner reach through active relationships",
        "Onsite MahaRERA training and partner education",
        "Certified partner network beyond Shilphata",
      ],
      kpi: "Track partner activation and CP-led walk-ins",
    },
    {
      title: "Digital demand engine",
      metric: "10–15",
      label: "Digital-led bookings / month",
      points: [
        "Always-on Meta Ads and property portals",
        "Weekly creative and audience improvements",
        "Lead scoring with follow-up within 24 hours",
      ],
      kpi: "Track qualified leads and cost per qualified lead",
    },
    {
      title: "Conversion levers",
      metric: "1RK → Retail",
      label: "Multiple entry points",
      points: [
        "Lead with the initial pricing advantage",
        "1RK, 1 & 2 BHK, jodi flats and retail inventory",
        "Site office, hoardings and road visibility drive walk-ins",
      ],
      kpi: "Track walk-in-to-booking conversion separately",
    },
  ],
  loop: ["Plan", "Activate", "Review", "Reallocate"],
  review: "Every Monday: review CP activation, ad performance, walk-in quality and the booking pipeline; move budget towards what converts.",
  qualification: "Proposed monthly operating targets, reviewed against actual walk-ins and bookings. Channel contributions are target ranges, not guaranteed results.",
} as const;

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

// Approx. road distances from the project pin (42WX+55M). Dosti Foundation School and
// Mumbra Railway Station were measured with OSRM on 3 Dec 2026; other figures are from
// the developer location sheet checked 30 Nov 2026. Angles are schematic, not bearings.
export const NEARBY_DESTINATIONS = [
  { category: "Education", name: "Guardian School", km: 2.5, angle: 215 },
  { category: "Education", name: "Om Public School", km: 3.2, angle: 350 },
  { category: "Shopping", name: "Lodha Xperia Mall", km: 4.4, angle: 65 },
  { category: "Education", name: "Dosti Foundation School", km: 4.4, angle: 305 },
  { category: "Education", name: "Lodha World School", km: 4.4, angle: 125 },
  { category: "Education", name: "Moonstar Global School", km: 4.6, angle: 240 },
  { category: "Shopping", name: "SMART Bazaar", km: 5.1, approx: true, angle: 15 },
  { category: "Healthcare", name: "GHC Hospitals, Kausa", km: 5.7, approx: true, angle: 325 },
  { category: "Education", name: "Pawar Public School", km: 6.1, approx: true, angle: 165 },
  { category: "Rail", name: "Diva Junction", km: 6.5, approx: true, angle: 260 },
  { category: "Healthcare", name: "Jupiter Hospital, Dombivli", km: 7.5, approx: true, angle: 105 },
  { category: "Shopping", name: "DMart, Dombivli East", km: 7.8, angle: 40 },
  { category: "Rail", name: "Mumbra Railway Station", km: 8.6, angle: 280 },
  { category: "Rail", name: "Dombivli Station", km: 11.3, angle: 85 },
  { category: "Shopping", name: "Vijay Sales", km: 11.7, angle: 185 },
  { category: "Shopping", name: "Metro Junction Mall", km: 14.1, angle: 145 },
  { category: "Airport", name: "Navi Mumbai Intl. Airport", km: 25, approx: true, angle: 195 },
] as const;

export const DISTANCE_SORTED_DESTINATIONS = [...NEARBY_DESTINATIONS].sort((a, b) => a.km - b.km);

export const FUTURE_LINKS = [
  { tag: "M12", name: "MMRDA Metro Line 12", detail: "23.57 km elevated Kalyan–Taloja corridor via Dombivli MIDC, Nilje and Taloja", status: "Under construction" },
  { tag: "ELV", name: "Airoli–Katai Naka Road", detail: "Phases 1–2 towards Mumbra in final-stage finishing; Katai leg projected late 2028", status: "Opening date TBD" },
  { tag: "HSR", name: "Bullet Train · Thane Station", detail: "Mumbai–Ahmedabad HSR; Thane station site approx. 11.6 km by road", status: "Under construction" },
] as const;
export const METRO_SOURCE = "http://www.mmrda.maharashtra.gov.in/en/projects/transport/metro-line-12/overview";

export const SITE_MAP_URL = "https://maps.app.goo.gl/SBYgstKy4fgff282A";
export const SITE_COORDINATES = { latitude: 19.1453896, longitude: 73.0480084 } as const;

export const DESTINATION_CATEGORIES = ["Shopping", "Education", "Healthcare", "Rail", "Airport"] as const;
export const DESTINATION_CATEGORY_COUNTS = Object.fromEntries(DESTINATION_CATEGORIES.map(category => [category, NEARBY_DESTINATIONS.filter(destination => destination.category === category).length]));
