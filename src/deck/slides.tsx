import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCountUp } from "@/deck/ScaledSlide";
import {
  AMENITIES,
  calculateManpowerReserve,
  calculateSellThroughUnits,
  calculateUnitQuote,
  DEFAULT_RATE_PER_SQFT,
  DISCLAIMER,
  DEVELOPER_ALIGNMENT_ITEMS,
  HOME_FEATURES,
  IMG,
  INITIAL_TEAM_ROLES,
  MANPOWER_COST_PERCENT,
  MARKETING_CHANNELS,
  RETAIL_POINTS,
  SALES_BATCHES,
  SELL_THROUGH_DEADLINE_YEARS,
  SELL_THROUGH_TARGET_PERCENT,
  SITE_SUPPORT_ITEMS,
  SKYLINE_PROPOSED_ROLES,
  TEAM_ROLES_AFTER_36,
  TOTAL_UNITS,
  TRAVEL_TIMES,
  UNIT_CONFIG,
  type UnitType,
} from "@/deck/data";

/* ---------- shared bits ---------- */

function Kicker({ children, tone = "gold" }: { children: ReactNode; tone?: "gold" | "wine" }) {
  return (
    <p className={`slide-kicker ${tone === "gold" ? "text-gold" : "text-burgundy"}`}>{children}</p>
  );
}

function PageFooter({ page, dark }: { page: number; dark?: boolean }) {
  return (
    <div
      className={`absolute bottom-10 left-24 right-24 flex items-center justify-between slide-footer ${
        dark ? "text-cream/60" : "text-wine-ink/60"
      }`}
    >
      <span className="tracking-[0.3em] uppercase">Central Maxima</span>
      <span className="slide-page">{String(page).padStart(2, "0")} / 17</span>
    </div>
  );
}

function Reveal({
  children,
  delay = 0,
  className = "",
  x = false,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  x?: boolean;
}) {
  return (
    <div
      className={`${x ? "rv-x" : "rv"} ${className}`}
      style={{ ["--d" as string]: `${delay}s` }}
    >
      {children}
    </div>
  );
}

/* ---------- 01 · Cover ---------- */

function CoverSlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute inset-0 shine">
        <img
          src={IMG.cinematicDuskHero}
          alt="Central Maxima tower at dusk"
          className="kb h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-burgundy-ink via-burgundy-ink/35 to-burgundy-ink/10" />
        <div className="absolute inset-0 bg-gradient-to-r from-burgundy-ink/70 via-transparent to-transparent" />
      </div>
      <div className="absolute inset-0 flex flex-col items-center pt-24 text-center">
        <Reveal delay={0.12}>
          <img
            src={IMG.skylineLogo}
            alt="Skyline Strategic Partner"
            className="h-[150px] w-[450px] object-contain"
          />
        </Reveal>
        <Reveal delay={0.32}>
          <p className="slide-kicker mt-3 text-gold-bright">Presents</p>
        </Reveal>
        <Reveal delay={0.52}>
          <div className="mt-16">
            <p className="slide-kicker text-cream/75">Shil–Mumbra · Residential &amp; Retail</p>
            <h1 className="slide-title-lg mt-5 text-cream">CENTRAL MAXIMA</h1>
            <p className="slide-subtitle mt-3 font-display italic font-semibold text-gold-bright">
              Live the Upgrade.
            </p>
          </div>
        </Reveal>
        <Reveal delay={0.8}>
          <div className="mt-10 inline-flex items-center gap-4 rounded-full border border-gold/40 bg-burgundy-ink/45 px-8 py-4 backdrop-blur-sm">
            <span className="pulse-dot h-2.5 w-2.5 rounded-full bg-gold" />
            <span className="slide-badge text-cream/90 tracking-[0.22em] uppercase">
              RERA Certificate Approved
            </span>
          </div>
        </Reveal>
      </div>
      <Reveal delay={1.05} className="absolute bottom-12 inset-x-0 text-center">
        <p className="slide-caption text-cream/65">Shilphata, Navi Mumbai · Grade A Destination</p>
      </Reveal>
    </div>
  );
}

/* ---------- 02 · Vision ---------- */

const VISION_STATS = [
  { value: "2", label: "Magnificent Towers" },
  { value: "1 & 2", label: "BHK Homes" },
  { value: "Retail", label: "Commercial Spaces" },
  { value: "Jodi", label: "Flat Options" },
];

function VisionSlide() {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <div className="absolute inset-y-0 left-0 w-[46%] pl-24 pr-16 flex flex-col justify-center">
        <Reveal x delay={0.1}>
          <Kicker tone="wine">The Structure</Kicker>
        </Reveal>
        <Reveal x delay={0.25}>
          <h2 className="slide-title mt-6 text-burgundy">
            One address.
            <br />
            Multiple possibilities.
          </h2>
        </Reveal>
        <Reveal x delay={0.45}>
          <p className="slide-body mt-8 max-w-[760px] text-wine-ink/80">
            A landmark of excellence, thoughtfully crafted for discerning professionals and
            forward-thinking families — a Grade A destination in the emerging hub of Shil–Mumbra
            that empowers every ambition.
          </p>
        </Reveal>
        <div className="mt-10 grid grid-cols-2 gap-x-10 gap-y-6 max-w-[760px]">
          {VISION_STATS.map((s, i) => (
            <Reveal key={s.label} x delay={0.6 + i * 0.12}>
              <div className="flex items-baseline gap-4 border-l-2 border-gold pl-5">
                <span className="slide-subtitle text-burgundy">{s.value}</span>
                <span className="slide-caption text-wine-ink/75 uppercase tracking-[0.14em]">
                  {s.label}
                </span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
      <Reveal delay={0.5} className="absolute inset-y-0 right-0 w-[52%]">
        <div className="absolute inset-8 overflow-hidden rounded-3xl shadow-2xl shine">
          <img
            src={IMG.towerDay}
            alt="Central Maxima tower"
            className="kb-slow kb h-full w-full object-cover"
          />
        </div>
      </Reveal>
      <PageFooter page={2} />
    </div>
  );
}

/* ---------- 03 · Connectivity ---------- */

function TimeRow({ place, minutes, delay }: { place: string; minutes: number; delay: number }) {
  const n = useCountUp(minutes, 1300, 500 + delay * 1000);
  return (
    <Reveal x delay={delay}>
      <div className="flex items-center justify-between border-b border-cream/20 py-4">
        <span className="slide-body-lg text-cream/95 font-light">{place}</span>
        <span className="flex items-baseline gap-2">
          <span className="slide-subtitle gold-shimmer font-display font-bold">
            {String(n).padStart(2, "0")}
          </span>
          <span className="slide-caption text-cream/60">min</span>
        </span>
      </div>
    </Reveal>
  );
}

function ConnectivitySlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute inset-0">
        <img src={IMG.duskCity} alt="City skyline" className="kb h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-burgundy-ink via-burgundy-ink/85 to-burgundy-ink/25" />
      </div>
      <div className="absolute inset-y-0 left-24 w-[760px] flex flex-col justify-center">
        <Reveal x delay={0.1}>
          <Kicker>Regional Growth Corridor</Kicker>
        </Reveal>
        <Reveal x delay={0.22}>
          <h2 className="slide-title mt-6 text-cream">At the Shil–Thane crossroads</h2>
        </Reveal>
        <div className="mt-10">
          {TRAVEL_TIMES.map((t, i) => (
            <TimeRow key={t.place} place={t.place} minutes={t.minutes} delay={0.4 + i * 0.15} />
          ))}
        </div>
        <Reveal delay={1.1}>
          <div className="mt-10 rounded-2xl border border-gold/35 bg-burgundy-ink/70 backdrop-blur-sm p-7">
            <p className="slide-body text-cream/85">
              Strategically positioned near the upcoming{" "}
              <span className="text-gold-bright">MMRDA Metro Line 12</span> corridor and the Kalyan
              Growth Centre — promising enhanced connectivity across the region.
            </p>
          </div>
        </Reveal>
      </div>
      <PageFooter page={3} dark />
    </div>
  );
}

/* ---------- 04 · Homes ---------- */

function HomeCard({
  title,
  desc,
  points,
  img,
  delay,
}: {
  title: string;
  desc: string;
  points: string[];
  img: string;
  delay: number;
}) {
  return (
    <Reveal delay={delay}>
      <div className="flex h-full flex-col rounded-3xl bg-white shadow-[0_24px_60px_-24px_rgba(78,22,34,0.35)] overflow-hidden">
        <div className="h-[380px] shine overflow-hidden">
          <img src={img} alt={title} className="kb h-full w-full object-cover" />
        </div>
        <div className="p-10">
          <h3 className="slide-subtitle text-burgundy">{title}</h3>
          <p className="slide-caption mt-3 text-wine-ink/70">{desc}</p>
          <ul className="mt-6 space-y-3">
            {points.map((pt) => (
              <li key={pt} className="slide-body flex items-start gap-4 text-wine-ink/85">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" />
                {pt}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Reveal>
  );
}

function HomesSlide() {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <div className="absolute left-24 top-16">
        <Reveal x delay={0.05}>
          <Kicker tone="wine">Residences</Kicker>
        </Reveal>
        <Reveal x delay={0.15}>
          <h2 className="slide-title mt-4 text-burgundy">Room for the way you live</h2>
        </Reveal>
      </div>
      <div className="absolute left-24 right-24 top-64 bottom-28 grid grid-cols-2 gap-12">
        <HomeCard
          title="Efficient 1BHK"
          desc="Smartly designed spaces that maximise utility without compromising on comfort."
          points={HOME_FEATURES.bhk1}
          img={IMG.interiorIso1}
          delay={0.35}
        />
        <HomeCard
          title="Spacious 2BHK"
          desc="Ample room for growing families with well-defined private and social zones."
          points={HOME_FEATURES.bhk2}
          img={IMG.interiorIso2}
          delay={0.5}
        />
      </div>
      <PageFooter page={4} />
    </div>
  );
}

/* ---------- 05/06 · Floor plans ---------- */

function PlanFrame({ img, caption, delay }: { img: string; caption: string; delay: number }) {
  return (
    <Reveal delay={delay}>
      <div className="flex h-full flex-col rounded-3xl bg-white shadow-[0_24px_60px_-24px_rgba(78,22,34,0.35)] overflow-hidden">
        <div className="flex flex-1 items-center justify-center p-8">
          <img src={img} alt={caption} className="max-h-full max-w-full object-contain" />
        </div>
        <div className="bg-burgundy px-10 py-5">
          <p className="slide-caption text-cream/90 uppercase tracking-[0.2em]">{caption}</p>
        </div>
      </div>
    </Reveal>
  );
}

function PlanSlide({
  page,
  kicker,
  title,
  plans,
}: {
  page: number;
  kicker: string;
  title: string;
  plans: { img: string; caption: string }[];
}) {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <div className="absolute left-24 top-16">
        <Reveal x delay={0.05}>
          <Kicker tone="wine">{kicker}</Kicker>
        </Reveal>
        <Reveal x delay={0.15}>
          <h2 className="slide-title mt-4 text-burgundy">{title}</h2>
        </Reveal>
      </div>
      <div className="absolute left-24 right-24 top-64 bottom-28 grid grid-cols-2 gap-12">
        {plans.map((pl, i) => (
          <PlanFrame key={pl.caption} img={pl.img} caption={pl.caption} delay={0.35 + i * 0.18} />
        ))}
      </div>
      <PageFooter page={page} />
    </div>
  );
}

/* ---------- 07 · Amenities ---------- */

function AmenitiesSlide() {
  const photos = [
    { img: IMG.gym, label: "Hi-Tech Gymnasium" },
    { img: IMG.kidsPlay, label: "Kids Play Area" },
    { img: IMG.tableTennis, label: "Indoor Games" },
  ];
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div
        className="absolute inset-0 opacity-25"
        style={{ backgroundImage: `url(${IMG.goldTexture})`, backgroundSize: "cover" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-burgundy-ink/40 via-transparent to-burgundy-ink/80" />
      <div className="absolute left-24 top-16 z-10">
        <Reveal x delay={0.05}>
          <Kicker>Amenities</Kicker>
        </Reveal>
        <Reveal x delay={0.15}>
          <h2 className="slide-title mt-4 text-cream">A better rhythm to everyday life</h2>
        </Reveal>
      </div>
      <div className="absolute left-24 right-24 top-72 bottom-36 z-10 grid grid-cols-3 gap-8">
        {photos.map((ph, i) => (
          <Reveal key={ph.label} delay={0.35 + i * 0.16}>
            <div className="relative h-full rounded-3xl overflow-hidden shadow-2xl shine">
              <img src={ph.img} alt={ph.label} className="kb h-full w-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-burgundy-ink/90 to-transparent px-8 pb-7 pt-16">
                <p className="slide-body-lg font-display font-semibold text-gold-bright">
                  {ph.label}
                </p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal delay={0.9} className="absolute bottom-20 left-24 right-24 z-10">
        <div className="flex items-center gap-6 justify-center flex-wrap">
          {AMENITIES.map((a) => (
            <span
              key={a}
              className="slide-badge rounded-full border border-gold/40 bg-burgundy-deep/60 px-8 py-3 text-cream/85 uppercase tracking-[0.16em] backdrop-blur-sm"
            >
              {a}
            </span>
          ))}
        </div>
      </Reveal>
    </div>
  );
}

/* ---------- 08 · Retail ---------- */

function RetailSlide() {
  return (
    <div className="slide-content bg-burgundy-deep text-cream">
      <div className="absolute inset-y-0 left-0 w-[55%] shine">
        <img
          src={IMG.retail}
          alt="Retail spaces at Central Maxima"
          className="kb h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-burgundy-deep/90" />
      </div>
      <div className="absolute inset-y-0 right-0 w-[45%] px-20 flex flex-col justify-center">
        <Reveal x delay={0.1}>
          <Kicker>Commercial</Kicker>
        </Reveal>
        <Reveal x delay={0.22}>
          <h2 className="slide-title mt-6 text-cream">A place for business to be seen</h2>
        </Reveal>
        <ul className="mt-10 space-y-5 max-w-[720px]">
          {RETAIL_POINTS.map((pt, i) => (
            <Reveal key={pt} x delay={0.42 + i * 0.13}>
              <li className="slide-body flex items-start gap-4 text-cream/85">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" />
                {pt}
              </li>
            </Reveal>
          ))}
        </ul>
        <Reveal delay={1.05}>
          <div className="rv-bar mt-12 h-0.5 w-full bg-gradient-to-r from-gold to-transparent" style={{ ["--d" as string]: "1.05s" }} />
        </Reveal>
        <Reveal delay={1.2}>
          <p className="slide-body-lg mt-8 font-display italic font-semibold text-gold-bright">
            Maximum Growth. Invest in the future.
          </p>
        </Reveal>
      </div>
      <PageFooter page={8} dark />
    </div>
  );
}

/* ---------- 09 · Growth ---------- */

function GrowthSlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div
        className="absolute inset-0 opacity-45 kb"
        style={{ backgroundImage: `url(${IMG.goldTexture})`, backgroundSize: "cover" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-burgundy-ink/55 via-burgundy-ink/35 to-burgundy-ink/75" />
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-40">
        <Reveal delay={0.15}>
          <Kicker>Grade A Destination · Shil–Mumbra</Kicker>
        </Reveal>
        <Reveal delay={0.35}>
          <h2 className="slide-title-lg mt-8">
            <span className="gold-shimmer font-display font-bold">Maximum Growth.</span>
          </h2>
        </Reveal>
        <Reveal delay={0.55}>
          <p className="slide-title mt-2 font-display italic text-cream/95">Invest in the future.</p>
        </Reveal>
        <Reveal delay={0.75}>
          <div className="rv-bar mt-12 h-0.5 w-64 bg-gradient-to-r from-transparent via-gold to-transparent" style={{ ["--d" as string]: "0.75s" }} />
        </Reveal>
        <Reveal delay={0.9}>
          <div className="mt-12 flex items-center gap-6">
            <span className="rounded-full border border-gold/50 bg-burgundy-deep/60 px-10 py-4 backdrop-blur-sm slide-body-lg tracking-[0.12em] uppercase text-gold-bright">
              RERA Certificate Approved
            </span>
          </div>
        </Reveal>
        <Reveal delay={1.05}>
          <p className="slide-body mt-8 max-w-[900px] text-cream/70">
            Retail spaces at a high-traffic intersection — highly lucrative for investment, with
            reduced external noise and enhanced safety and security.
          </p>
        </Reveal>
      </div>
      <PageFooter page={9} dark />
    </div>
  );
}

/* ---------- 10–15 · Developer discussion ---------- */

function DiscussionHeader({
  chapter,
  title,
  subtitle,
}: {
  chapter: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="absolute left-24 right-24 top-12">
      <div className="flex items-center gap-5">
        <Kicker tone="wine">Developer discussion</Kicker>
        <span className="h-px flex-1 bg-gold/50" />
        <span className="slide-caption text-wine-ink/60">{chapter}</span>
      </div>
      <h2 className="slide-title mt-5 text-burgundy">{title}</h2>
      <p className="slide-caption mt-3 max-w-[1450px] text-wine-ink/70">{subtitle}</p>
    </div>
  );
}

function ListRows({ items, dark = false }: { items: readonly string[]; dark?: boolean }) {
  return (
    <ul className="space-y-5">
      {items.map((item, i) => (
        <li key={item} className={`flex items-start gap-5 slide-body ${dark ? "text-cream/90" : "text-wine-ink/85"}`}>
          <span className="mt-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold/60 slide-caption text-gold">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);

function PriceDiscussionSlide() {
  const [unitType, setUnitType] = useState<UnitType>("1 BHK");
  const [area, setArea] = useState(372);
  const [rate, setRate] = useState(DEFAULT_RATE_PER_SQFT);
  const [developmentCharge, setDevelopmentCharge] = useState(3);
  const quote = calculateUnitQuote(area, rate, developmentCharge);

  const changeUnitType = (nextType: UnitType) => {
    setUnitType(nextType);
    setArea(UNIT_CONFIG[nextType].areasSqFt[0] ?? 372);
    setDevelopmentCharge(UNIT_CONFIG[nextType].developmentChargeLakhs);
  };

  return (
    <div className="slide-content bg-cream text-wine-ink">
      <DiscussionHeader
        chapter="01 / 06 · PRICING"
        title="A transparent price framework"
        subtitle="Usable-area pricing starts from the figures shared for discussion. Adjust the values to test a live estimate."
      />
      <div className="absolute inset-x-24 bottom-28 top-[280px] grid grid-cols-12 gap-12">
        <div className="col-span-5 flex flex-col justify-center">
          <Kicker tone="wine">Unit mix</Kicker>
          <div className="mt-7 flex items-end gap-5">
            <span className="slide-title-lg text-burgundy">{TOTAL_UNITS}</span>
            <span className="slide-body-lg pb-3 text-wine-ink/70">total units</span>
          </div>
          <div className="mt-9 space-y-6">
            {Object.entries(UNIT_CONFIG).map(([type, details]) => (
              <div key={type} className="border-l-2 border-gold pl-6">
                <p className="slide-body-lg font-semibold text-burgundy">{type}</p>
                <p className="slide-caption mt-2 text-wine-ink/75">
                  {details.areasSqFt.join(" · ")} sq ft
                </p>
                <p className="slide-caption mt-1 text-wine-ink/60">
                  Development charge: ₹{details.developmentChargeLakhs} lakh
                </p>
              </div>
            ))}
          </div>
          <p className="slide-caption mt-8 max-w-[620px] text-wine-ink/55">
            Pricing basis: usable area × rate per sq ft, plus development charges.
          </p>
        </div>

        <div className="col-span-7 flex flex-col justify-center">
          <div className="h-full rounded-lg border border-gold/40 bg-burgundy-ink p-9 text-cream shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="slide-kicker text-gold-bright">Live estimate</p>
                <p className="slide-caption mt-2 text-cream/60">Change inputs to recalculate instantly</p>
              </div>
              <span className="slide-caption rounded-full border border-gold/40 px-5 py-2 text-gold-bright">₹ / sq ft</span>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-5">
              {(["1 BHK", "2 BHK"] as const).map((type) => (
                <Button
                  key={type}
                  type="button"
                  variant="ghost"
                  aria-pressed={unitType === type}
                  onClick={() => changeUnitType(type)}
                  className={`h-[70px] rounded-md border slide-body-lg ${unitType === type ? "border-gold bg-gold text-burgundy-ink" : "border-cream/25 text-cream hover:bg-cream/10"}`}
                >
                  {type}
                </Button>
              ))}
            </div>

            <div className="mt-6">
              <label className="slide-caption text-cream/70" htmlFor="unit-area">Usable area · sq ft</label>
              <div className="mt-2 flex items-center gap-4">
                <Input
                  id="unit-area"
                  type="number"
                  min="1"
                  step="1"
                  value={area}
                  aria-label="Usable area in square feet"
                  onChange={(event) => setArea(Math.max(0, Number(event.currentTarget.value) || 0))}
                  className="h-[68px] border-gold/40 bg-cream text-[30px] text-burgundy"
                />
                <div className="flex shrink-0 gap-2">
                  {UNIT_CONFIG[unitType].areasSqFt.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant="ghost"
                      aria-label={`Set area to ${preset} square feet`}
                      aria-pressed={area === preset}
                      onClick={() => setArea(preset)}
                      className={`h-[58px] min-w-[94px] rounded-md border slide-caption ${area === preset ? "border-gold text-gold-bright" : "border-cream/20 text-cream/65 hover:text-cream"}`}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-5">
              <label className="slide-caption text-cream/70">
                Rate · ₹ per sq ft
                <Input
                  type="number"
                  min="0"
                  step="100"
                  value={rate}
                  aria-label="Rate per square foot in rupees"
                  onChange={(event) => setRate(Math.max(0, Number(event.currentTarget.value) || 0))}
                  className="mt-2 h-[64px] border-gold/40 bg-cream text-[28px] text-burgundy"
                />
              </label>
              <label className="slide-caption text-cream/70">
                Development · ₹ lakh
                <Input
                  type="number"
                  min="0"
                  step="0.1"
                  value={developmentCharge}
                  aria-label="Development charge in lakh rupees"
                  onChange={(event) => setDevelopmentCharge(Math.max(0, Number(event.currentTarget.value) || 0))}
                  className="mt-2 h-[64px] border-gold/40 bg-cream text-[28px] text-burgundy"
                />
              </label>
            </div>

            <div className="mt-6 flex items-end justify-between border-t border-gold/30 pt-5">
              <div className="space-y-1 slide-caption text-cream/65">
                <p>Base price: {money(quote.basePriceRupees)}</p>
                <p>Development: {money(quote.developmentChargeRupees)}</p>
              </div>
              <div className="text-right" aria-live="polite">
                <p className="slide-caption text-gold-bright">Estimated total</p>
                <p className="slide-subtitle mt-1 text-cream">₹{(quote.totalRupees / 100_000).toFixed(2)} lakh</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <PageFooter page={10} dark />
    </div>
  );
}

function SalesStrategySlide() {
  const [totalUnits, setTotalUnits] = useState(TOTAL_UNITS);
  const [targetPercent, setTargetPercent] = useState(SELL_THROUGH_TARGET_PERCENT);
  const targetUnits = calculateSellThroughUnits(totalUnits, targetPercent);

  return (
    <div className="slide-content bg-cream text-wine-ink">
      <DiscussionHeader
        chapter="02 / 06 · SALES STRATEGY"
        title="A measured release, with room to grow"
        subtitle="The proposed rate rises by ₹500 per sq ft at each 35-unit step. The supplied schedule currently covers units 1–175."
      />
      <div className="absolute left-24 right-24 top-[300px]">
        <div className="grid grid-cols-5 gap-5">
          {SALES_BATCHES.map((batch, i) => (
            <div key={batch.label} className="min-h-[245px] border-t-4 border-gold bg-white/70 px-6 py-7 shadow-sm">
              <p className="slide-caption text-wine-ink/55">STEP {String(i + 1).padStart(2, "0")}</p>
              <p className="slide-body mt-5 text-wine-ink">{batch.label}</p>
              <p className="slide-subtitle mt-5 text-burgundy">₹{batch.rate.toLocaleString("en-IN")}</p>
              <p className="slide-caption mt-1 text-wine-ink/60">per sq ft</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-12 items-center gap-10 rounded-lg bg-burgundy-ink px-9 py-7 text-cream">
          <div className="col-span-4">
            <p className="slide-kicker text-gold-bright">Sell-off goal</p>
            <p className="slide-caption mt-2 text-cream/70">Within {SELL_THROUGH_DEADLINE_YEARS} years of project completion</p>
          </div>
          <label className="col-span-3 slide-caption text-cream/70">
            Total units
            <Input
              type="number"
              min="0"
              step="1"
              value={totalUnits}
              aria-label="Total units for sell-off calculation"
              onChange={(event) => setTotalUnits(Math.max(0, Number(event.currentTarget.value) || 0))}
              className="mt-2 h-[62px] border-gold/40 bg-cream text-[28px] text-burgundy"
            />
          </label>
          <label className="col-span-2 slide-caption text-cream/70">
            Target · %
            <Input
              type="number"
              min="0"
              max="100"
              step="1"
              value={targetPercent}
              aria-label="Sell-off target percentage"
              onChange={(event) => setTargetPercent(Math.min(100, Math.max(0, Number(event.currentTarget.value) || 0)))}
              className="mt-2 h-[62px] border-gold/40 bg-cream text-[28px] text-burgundy"
            />
          </label>
          <div className="col-span-3 text-right" aria-live="polite">
            <p className="slide-caption text-gold-bright">Calculated sell-off</p>
            <p className="slide-subtitle mt-1 text-cream">{targetUnits} units</p>
          </div>
        </div>
      </div>
      <PageFooter page={11} />
    </div>
  );
}

function MarketingPartnersSlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute inset-y-0 left-0 w-[45%]">
        <img src={IMG.retail} alt="Central Maxima retail frontage" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-burgundy-ink/10 via-burgundy-ink/35 to-burgundy-ink" />
      </div>
      <div className="absolute left-[49%] right-24 top-14">
        <Kicker>Developer discussion</Kicker>
        <p className="slide-caption mt-3 text-cream/55">03 / 06 · MARKETING &amp; CHANNEL PARTNERS</p>
        <h2 className="slide-title mt-5 text-cream">Build reach, align the spend</h2>
      </div>
      <div className="absolute left-[49%] right-24 top-[320px] grid grid-cols-2 gap-12">
        <div>
          <p className="slide-kicker mb-6 text-gold-bright">Proposed channels</p>
          <ListRows items={MARKETING_CHANNELS} dark />
        </div>
        <div className="border-l border-gold/40 pl-10">
          <p className="slide-kicker mb-6 text-gold-bright">For developer alignment</p>
          <div className="space-y-8">
            <div>
              <p className="slide-body-lg text-cream">Marketing spend</p>
              <p className="slide-caption mt-2 text-cream/65">To be aligned to actuals / approved budget</p>
            </div>
            <div>
              <p className="slide-body-lg text-cream">Channel partner brokerage</p>
              <p className="slide-caption mt-2 text-cream/65">As per the developer’s plan; amount to confirm</p>
            </div>
          </div>
          <div className="mt-10 inline-flex items-center gap-4 border border-gold/40 px-6 py-4 slide-caption text-gold-bright">
            Actuals and brokerage remain open for discussion
          </div>
        </div>
      </div>
      <PageFooter page={12} dark />
    </div>
  );
}

function TeamCommercialSlide() {
  const [revenue, setRevenue] = useState("");
  const [percent, setPercent] = useState(MANPOWER_COST_PERCENT);
  const reserve = calculateManpowerReserve(Number(revenue) || 0, percent);

  return (
    <div className="slide-content bg-cream text-wine-ink">
      <DiscussionHeader
        chapter="04 / 06 · TEAM & COMMERCIAL PLAN"
        title="Scale the team with the sales milestone"
        subtitle="The roles and amounts below are discussion inputs. Salary period is not specified and should be confirmed before finalising."
      />
      <div className="absolute left-24 right-24 top-[280px] grid grid-cols-12 gap-10">
        <div className="col-span-5 border-r border-gold/50 pr-10">
          <Kicker tone="wine">First 35 units</Kicker>
          <div className="mt-6 space-y-4">
            {INITIAL_TEAM_ROLES.map((item) => (
              <div key={item.role} className="flex items-center justify-between border-b border-wine-ink/15 pb-3">
                <span className="slide-body text-wine-ink">{item.role}</span>
                <span className="slide-subtitle text-burgundy">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="col-span-7">
          <Kicker tone="wine">From unit 36</Kicker>
          <div className="mt-6 grid grid-cols-2 gap-x-10 gap-y-3">
            {TEAM_ROLES_AFTER_36.map((item) => (
              <div key={item.role} className="flex items-center justify-between border-b border-wine-ink/15 pb-3">
                <span className="slide-caption text-wine-ink">{item.count} · {item.role}</span>
                <span className="slide-caption text-burgundy">
                  {item.salary === null ? "To confirm" : `₹${item.salary.toLocaleString("en-IN")} each`}
                </span>
              </div>
            ))}
          </div>
          <p className="slide-caption mt-4 text-wine-ink/55">Listed salary figures only; period and unlisted role costs to confirm.</p>
        </div>
      </div>

      <div className="absolute bottom-28 left-24 right-24 grid grid-cols-12 items-center gap-8 border-t border-gold/60 pt-6">
        <div className="col-span-4">
          <p className="slide-kicker text-burgundy">Commercial model</p>
          <p className="slide-caption mt-2 text-wine-ink/65">Manpower reserve: revenue × 3% · Marketing and brokerage at actuals / agreed plan</p>
        </div>
        <label className="col-span-3 slide-caption text-wine-ink/65">
          Revenue scenario · ₹
          <Input
            type="number"
            min="0"
            step="100000"
            value={revenue}
            aria-label="Revenue scenario for manpower estimate"
            onChange={(event) => setRevenue(event.currentTarget.value)}
            className="mt-2 h-[60px] border-gold/50 bg-white text-[26px] text-burgundy"
            placeholder="Enter amount"
          />
        </label>
        <label className="col-span-2 slide-caption text-wine-ink/65">
          Manpower · %
          <Input
            type="number"
            min="0"
            step="0.1"
            value={percent}
            aria-label="Manpower percentage of revenue"
            onChange={(event) => setPercent(Math.max(0, Number(event.currentTarget.value) || 0))}
            className="mt-2 h-[60px] border-gold/50 bg-white text-[26px] text-burgundy"
          />
        </label>
        <div className="col-span-3 text-right" aria-live="polite">
          <p className="slide-caption text-wine-ink/60">Estimated manpower reserve</p>
          <p className="slide-body-lg mt-1 text-burgundy">{revenue ? money(reserve) : "Enter revenue"}</p>
        </div>
      </div>
      <PageFooter page={13} />
    </div>
  );
}

function RequirementsSupportSlide() {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <div className="absolute right-0 top-0 h-full w-[38%]">
        <img src={IMG.towerGoldPortrait} alt="Central Maxima tower at golden hour" className="h-full w-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-r from-cream via-cream/30 to-transparent" />
      </div>
      <div className="absolute left-24 top-14 w-[58%]">
        <DiscussionHeader
          chapter="05 / 06 · REQUIREMENTS & SITE SUPPORT"
          title="Set the team up to execute"
          subtitle="Operational support to align before the sales team is deployed."
        />
      </div>
      <div className="absolute bottom-32 left-24 top-[330px] w-[58%]">
        <ListRows items={SITE_SUPPORT_ITEMS} />
        <div className="mt-10 border-l-2 border-gold pl-6">
          <p className="slide-caption text-burgundy">Site movement</p>
          <p className="slide-body mt-2 text-wine-ink/75">Pickup and drop support from Diva and Dombivli</p>
        </div>
      </div>
      <PageFooter page={14} />
    </div>
  );
}

function RolesResponsibilitiesSlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute inset-0 opacity-25">
        <img src={IMG.goldTexture} alt="" className="h-full w-full object-cover" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-burgundy-ink/45 via-burgundy-ink/65 to-burgundy-ink/95" />
      <div className="absolute left-24 right-24 top-14">
        <Kicker>Developer discussion</Kicker>
        <p className="slide-caption mt-3 text-cream/55">06 / 06 · PROPOSED COLLABORATION</p>
        <h2 className="slide-title mt-5 text-cream">Clear roles. Shared alignment.</h2>
        <p className="slide-caption mt-3 text-cream/65">Proposed discussion points only — confirm scope and ownership together.</p>
      </div>
      <div className="absolute bottom-32 left-24 right-24 top-[330px] grid grid-cols-2 gap-12">
        <div className="border-t-2 border-gold pt-7">
          <p className="slide-kicker mb-7 text-gold-bright">Skyline · proposed</p>
          <ListRows items={SKYLINE_PROPOSED_ROLES} dark />
        </div>
        <div className="border-t-2 border-cream/35 pt-7">
          <p className="slide-kicker mb-7 text-cream">Developer · to align</p>
          <ListRows items={DEVELOPER_ALIGNMENT_ITEMS} dark />
        </div>
      </div>
      <PageFooter page={15} dark />
    </div>
  );
}

/* ---------- 10 · Gallery ---------- */

function GallerySlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute left-24 top-16 z-10">
        <Reveal x delay={0.05}>
          <Kicker>Experience</Kicker>
        </Reveal>
        <Reveal x delay={0.15}>
          <h2 className="slide-title mt-4 text-cream">Life, elevated</h2>
        </Reveal>
      </div>
      <div className="absolute left-24 right-24 top-64 bottom-28 grid grid-cols-12 grid-rows-2 gap-6">
        <Reveal delay={0.3} className="col-span-7 row-span-2">
          <div className="h-full rounded-3xl overflow-hidden shadow-2xl shine">
            <img src={IMG.interiorIso3} alt="Living spaces" className="kb h-full w-full object-cover" />
          </div>
        </Reveal>
        <Reveal delay={0.45} className="col-span-5 row-span-1">
          <div className="h-full rounded-3xl overflow-hidden shadow-2xl shine">
            <img src={IMG.towerGoldPortrait} alt="Tower at golden hour" className="kb h-full w-full object-cover object-top" />
          </div>
        </Reveal>
        <Reveal delay={0.6} className="col-span-3 row-span-1">
          <div className="h-full rounded-3xl overflow-hidden shadow-2xl shine">
            <img src={IMG.aerial} alt="Aerial view" className="kb h-full w-full object-cover" />
          </div>
        </Reveal>
        <Reveal delay={0.75} className="col-span-2 row-span-1">
          <div className="h-full rounded-3xl overflow-hidden shadow-2xl shine">
            <img src={IMG.heroSunset} alt="Sunset render" className="kb h-full w-full object-cover" />
          </div>
        </Reveal>
      </div>
      <PageFooter page={16} dark />
    </div>
  );
}

/* ---------- 11 · Closing ---------- */

function ClosingSlide() {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <div className="absolute right-20 top-12 bottom-56 w-[48%]">
        <img
          src={IMG.closingTower}
          alt="Central Maxima tower"
          className="kb-slow kb h-full w-full object-contain"
        />
      </div>
      <div className="absolute inset-y-0 left-0 z-10 flex w-[52%] flex-col justify-center px-24 pb-40">
        <Reveal x delay={0.15}>
          <Kicker tone="wine">Make Your Next Move</Kicker>
        </Reveal>
        <Reveal x delay={0.3}>
          <h2 className="slide-title-lg mt-6 text-burgundy">
            Make your next move <span className="font-display italic text-gold">Central</span>
          </h2>
        </Reveal>
        <Reveal x delay={0.5}>
          <p className="slide-body-lg mt-8 max-w-[760px] text-wine-ink/80">
            Experience excellence at a well-connected address in Shilphata.
          </p>
        </Reveal>
        <Reveal x delay={0.7}>
          <div className="mt-10 space-y-5 border-l-2 border-gold pl-6">
            <p className="slide-body-lg text-wine-ink">Shilphata, Navi Mumbai</p>
            <p className="slide-caption text-wine-ink/70">RERA Certificate Approved</p>
          </div>
        </Reveal>
      </div>
      <div className="absolute inset-x-24 bottom-10 z-20 flex h-36 items-end justify-between gap-12">
        <div className="max-w-[1220px] pb-2">
          <p className="slide-caption text-wine-ink/55">{DISCLAIMER}</p>
          <p className="slide-page mt-3 text-burgundy/60">17 / 17</p>
        </div>
        <div className="flex h-20 w-[250px] shrink-0 items-center justify-center pb-2">
          <img
            src={IMG.skylineLogo}
            alt="Skyline Strategic Partner"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      </div>
    </div>
  );
}

/* ---------- registry ---------- */

export const SLIDES = [
  { id: "cover", title: "Central Maxima", Component: CoverSlide },
  { id: "vision", title: "One Address. Multiple Possibilities.", Component: VisionSlide },
  { id: "connectivity", title: "At the Shil–Thane Crossroads", Component: ConnectivitySlide },
  { id: "homes", title: "Room for the Way You Live", Component: HomesSlide },
  { id: "plan-1bhk", title: "1BHK Floor Plans", Component: () => (
      <PlanSlide
        page={5}
        kicker="Unit Plans"
        title="Efficient 1BHK layouts"
        plans={[
          { img: IMG.plan1bhk1, caption: "1BHK · Unit Plan A" },
          { img: IMG.plan1bhk2, caption: "1BHK · Unit Plan B" },
        ]}
      />
    ) },
  { id: "plan-2bhk", title: "2BHK Floor Plans", Component: () => (
      <PlanSlide
        page={6}
        kicker="Unit Plans"
        title="Spacious 2BHK layouts"
        plans={[
          { img: IMG.plan2bhk1, caption: "2BHK · Unit Plan A" },
          { img: IMG.plan2bhk2, caption: "2BHK · Unit Plan B" },
        ]}
      />
    ) },
  { id: "amenities", title: "A Better Rhythm to Everyday Life", Component: AmenitiesSlide },
  { id: "retail", title: "A Place for Business to Be Seen", Component: RetailSlide },
  { id: "growth", title: "Maximum Growth", Component: GrowthSlide },
  { id: "discussion-pricing", title: "Developer Discussion · Unit Pricing", Component: PriceDiscussionSlide },
  { id: "discussion-sales", title: "Sales Strategy · Price Steps", Component: SalesStrategySlide },
  { id: "discussion-marketing", title: "Marketing & Channel Partners", Component: MarketingPartnersSlide },
  { id: "discussion-team", title: "Team & Commercial Plan", Component: TeamCommercialSlide },
  { id: "discussion-support", title: "Requirements & Site Support", Component: RequirementsSupportSlide },
  { id: "discussion-roles", title: "Proposed Roles & Responsibilities", Component: RolesResponsibilitiesSlide },
  { id: "gallery", title: "Life, Elevated", Component: GallerySlide },
  { id: "closing", title: "Make Your Next Move Central", Component: ClosingSlide },
];
