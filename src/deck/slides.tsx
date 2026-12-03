import { TrainFront, Route, Building2, ShoppingCart, GraduationCap, Hospital, MapPin, Plane, Users, Megaphone, Target, ArrowRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCountUp } from "@/deck/ScaledSlide";
import {
  AMENITIES,
  DISTANCE_SORTED_DESTINATIONS,
  NEARBY_DESTINATIONS,
  COMPETITORS, OUR_EDGE, THEIR_EDGE, BOOKING_ENGINE, travelValue,
  FUTURE_LINKS,
  SITE_MAP_URL,
  calculateUnitQuote,
  DEFAULT_RATE_PER_SQFT,
  DISCLAIMER,
  DEVELOPER_ALIGNMENT_ITEMS,
  HOME_FEATURES,
  IMG,
  COMMON_TEAM_ROLES,
  INITIAL_TEAM_ROLES,
  MARKETING_CHANNELS,
  RETAIL_POINTS,
  SALES_BATCHES,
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
      <span className="inline-flex h-[84px] w-[72px] items-center justify-center rounded-md bg-burgundy-ink/55 p-2 backdrop-blur-md"><img src={IMG.centralMaximaLogo} alt="Central Maxima" className="h-full w-full object-contain" /></span>
      <span className="inline-flex h-[64px] items-center rounded-md bg-burgundy-ink/55 px-5 py-2 backdrop-blur-md">
        <img src={IMG.skylineLogo} alt="Skyline Strategic Partner" className="h-[44px] w-auto object-contain" />
      </span>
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

function SkylineOpeningSlide() {
  return <div className="slide-content bg-burgundy-ink text-cream">
    <img src={IMG.skylineOpening} alt="Modern residential skyline" className="absolute inset-0 h-full w-full object-cover kb" />
    <div className="absolute inset-0 bg-burgundy-ink/60" />
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      <Reveal><img src={IMG.skylineLogo} alt="Skyline Strategic Partner" className="h-[280px] w-[840px] object-contain" /></Reveal>
      <Reveal delay={0.3}><p className="slide-kicker mt-10 text-gold-bright">Presents</p></Reveal>
    </div>
  </div>;
}

function CoverSlide() {
  return <div className="slide-content bg-burgundy-ink text-cream">
    <img src={IMG.cinematicDuskHero} alt="Central Maxima tower at dusk" className="absolute inset-0 h-full w-full object-cover kb" />
    <div className="absolute inset-0 bg-gradient-to-t from-burgundy-ink via-burgundy-ink/35 to-burgundy-ink/10" />
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
      <Reveal>
        <img
          src={IMG.centralMaximaLogo}
          alt="Central Maxima"
          className="h-[462px] w-auto object-contain drop-shadow-[0_18px_40px_rgba(20,6,10,0.55)]"
        />
      </Reveal>
      <Reveal delay={0.25}><p className="slide-subtitle mt-6 font-display italic text-gold-bright">Live the Upgrade.</p></Reveal>
      <Reveal delay={0.5}><p className="slide-body mt-10 text-cream">Shilphata</p></Reveal>
    </div>
  </div>;
}

/* ---------- 02 · Vision ---------- */

const VISION_STATS = [
  { value: "2", label: "Magnificent Towers" },
  { value: "1RK, 1 & 2 BHK", label: "Homes" },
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
            <Reveal key={s.label} x delay={0.6 + i * 0.12} className={s.label === "Homes" ? "col-span-2 row-start-2" : ""}>
              <div className="flex items-baseline gap-4 border-l-2 border-gold pl-5">
                <span className="slide-subtitle whitespace-nowrap text-burgundy">{s.value}</span>
                <span className="slide-caption text-wine-ink/75 uppercase tracking-[0.14em]">
                  {s.label}
                </span>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
      <Reveal delay={0.5} className="absolute top-[130px] right-8 h-[820px] w-[50%]">
        <div className="h-full w-full overflow-hidden rounded-3xl shadow-2xl shine">
          <img
            src={IMG.towerDay}
            alt="Central Maxima tower"
            className="h-full w-full scale-[1.12] object-cover object-center"
          />
        </div>
      </Reveal>
      <PageFooter page={2} />
    </div>
  );
}

/* ---------- 03 · Connectivity ---------- */

function ConnectivitySlide() {
  const icons = [Route, TrainFront, Building2, Building2, TrainFront, TrainFront, Plane];
  return <div className="slide-content bg-cream text-wine-ink">
    <div className="absolute left-24 top-16 w-[750px]">
      <Kicker tone="wine">Connected Shilphata</Kicker>
      <h2 className="slide-title mt-6 text-burgundy">An address that connects.</h2>
      <div className="mt-6 space-y-0">{TRAVEL_TIMES.map((t, i) => {
        const Icon = icons[i] ?? Route;
        const v = travelValue(t);
        return <div key={t.place} className="flex items-center gap-5 border-b border-gold/40 py-[10px]">
          <Icon size={36} className="shrink-0 text-burgundy" />
          <span className="slide-body flex-1">{t.place}</span><span className="slide-subtitle text-burgundy" style={{ fontSize: 44 }}>{v.value}<small className="slide-caption ml-2">{v.unit}</small></span>
        </div>;
      })}</div>
      <p className="slide-caption mt-3 text-wine-ink/60">Brochure travel times · km = approx. road distance from site</p>
      <div className="mt-8 border-l-4 border-gold pl-6">
        <p className="slide-kicker text-burgundy">Looking ahead · future links</p>
        <div className="mt-4 space-y-4">{FUTURE_LINKS.map((f) => <div key={f.tag} className="flex items-start gap-4">
          <span className="slide-badge shrink-0 bg-burgundy px-3 py-1 font-semibold text-cream">{f.tag}</span>
          <div className="min-w-0"><p className="slide-caption font-semibold text-burgundy">{f.name} <span className="font-normal text-wine-ink/60">· {f.status}</span></p></div>
        </div>)}</div>
      </div>
    </div>
    <div className="absolute right-16 top-16 bottom-28 w-[930px] overflow-hidden">
      <img src={IMG.regionMap} alt="OpenStreetMap road map of Shilphata, Diva, Mahape and the surrounding region" className="h-full w-full object-cover" />
      <div className="absolute flex items-center justify-center rounded-md bg-burgundy-ink px-5 py-2 shadow-lg" style={{ left: "30.5%", top: "39.5%", width: "24%", height: "7%" }}>
        <img src={IMG.centralMaximaLogo} alt="Central Maxima" className="h-full w-auto object-contain" />
      </div>
      <div className="absolute top-6 left-6 bg-burgundy-ink px-6 py-4 text-cream"><p className="slide-body flex items-center gap-3"><MapPin /> Shilphata region</p></div>
      <a href={SITE_MAP_URL} target="_blank" rel="noreferrer" className="absolute bottom-0 left-0 right-0 flex justify-between bg-cream/95 p-4 slide-caption text-wine-ink"><span>© OpenStreetMap contributors</span><span>View map ↗</span></a>
    </div>
    <PageFooter page={3} />
  </div>;
}

const RINGS_KM = [5, 10, 15];
const MAP_MAX_KM = 15;
const destinationIcon = (category: string) => category === "Shopping" ? ShoppingCart : category === "Education" ? GraduationCap : category === "Healthcare" ? Hospital : category === "Rail" ? TrainFront : Plane;
const destinationDistance = (destination: (typeof NEARBY_DESTINATIONS)[number]) => `${"approx" in destination ? "~" : ""}${destination.km} km`;

function NearbyDestinationsSlide() {
  const cx = 896, cy = 360, radius = 260;
  const within = NEARBY_DESTINATIONS.filter((destination) => destination.km <= MAP_MAX_KM);
  const leftLabels = within.filter((destination) => Math.cos(destination.angle * Math.PI / 180) < 0).sort((a, b) => Math.sin(a.angle * Math.PI / 180) - Math.sin(b.angle * Math.PI / 180));
  const rightLabels = within.filter((destination) => Math.cos(destination.angle * Math.PI / 180) >= 0).sort((a, b) => Math.sin(a.angle * Math.PI / 180) - Math.sin(b.angle * Math.PI / 180));
  const labelPositions = new Map<string, { x: number; y: number }>();
  leftLabels.forEach((destination, index) => labelPositions.set(destination.name, { x: 342, y: 60 + index * 85 }));
  rightLabels.forEach((destination, index) => labelPositions.set(destination.name, { x: 1450, y: 60 + index * 85 }));
  const airport = NEARBY_DESTINATIONS.find((destination) => destination.category === "Airport");
  return <div className="slide-content bg-cream text-wine-ink">
    <div className="absolute left-24 top-14">
      <Kicker tone="wine">Around Central Maxima</Kicker>
      <h2 className="slide-title mt-4 text-burgundy">Everything, within reach.</h2>
    </div>
    <div className="absolute right-24 top-16 flex items-center gap-6">
      {["Shopping", "Education", "Healthcare", "Rail"].map((category) => {
        const Icon = destinationIcon(category);
        return <div key={category} data-category={category} className="destination-marker flex items-center gap-2">
          <span className="destination-icon flex h-9 w-9 items-center justify-center rounded-full"><Icon size={18} /></span>
          <span className="slide-chrome">{category}</span>
        </div>;
      })}
    </div>
    {airport && <div data-category="Airport" className="destination-marker absolute right-24 top-[142px] flex items-center gap-3 rounded-full border border-gold/40 px-5 py-2">
      <Plane size={22} className="destination-list-icon" /><span className="slide-chrome">{airport.name}</span><span className="slide-chrome font-semibold text-burgundy">{destinationDistance(airport)}</span>
    </div>}
    <div className="absolute inset-x-16 top-[195px] h-[720px]">
      <svg viewBox="0 0 1792 720" className="absolute inset-0 h-full w-full">
        <defs><radialGradient id="mapGlow"><stop offset="0%" stopColor="var(--cm-gold)" stopOpacity="0.24" /><stop offset="100%" stopColor="var(--cm-gold)" stopOpacity="0" /></radialGradient></defs>
        <circle cx={cx} cy={cy} r={radius} fill="url(#mapGlow)" />
        {RINGS_KM.map((km) => <g key={km}>
          <circle cx={cx} cy={cy} r={(km / MAP_MAX_KM) * radius} fill="none" stroke="var(--cm-gold)" strokeOpacity="0.7" strokeDasharray="6 10" strokeWidth="2" />
          <text x={cx + 8} y={cy - (km / MAP_MAX_KM) * radius - 8} fill="var(--cm-burgundy)" fontSize="18" fontWeight="600">{km} km</text>
        </g>)}
        {within.map((destination) => {
          const angle = (destination.angle * Math.PI) / 180;
          const markerRadius = (destination.km / MAP_MAX_KM) * radius;
          const label = labelPositions.get(destination.name);
          if (!label) return null;
          return <g key={destination.name} data-category={destination.category} className="destination-marker">
            <line x1={cx + markerRadius * Math.cos(angle)} y1={cy + markerRadius * Math.sin(angle)} x2={label.x} y2={label.y} stroke="var(--destination-color)" strokeOpacity="0.38" strokeWidth="2" />
          </g>;
        })}
      </svg>
      {within.map((destination) => {
        const angle = (destination.angle * Math.PI) / 180;
        const markerRadius = (destination.km / MAP_MAX_KM) * radius;
        const x = cx + markerRadius * Math.cos(angle), y = cy + markerRadius * Math.sin(angle);
        const label = labelPositions.get(destination.name);
        if (!label) return null;
        const right = Math.cos(angle) >= 0;
        const Icon = destinationIcon(destination.category);
        return <div key={destination.name} data-category={destination.category} className="destination-marker absolute" style={{ left: x, top: y }}>
          <span className="destination-icon absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-md ring-4 ring-cream"><Icon size={18} /></span>
          <div className="absolute w-[240px] rounded-md bg-cream/95 px-3 py-2 shadow-sm" style={{ left: label.x - x, top: label.y - y, transform: `translate(${right ? "12px" : "calc(-100% - 12px)"}, -50%)`, textAlign: right ? "left" : "right" }}>
            <p className="text-[19px] font-medium leading-[1.15] text-wine-ink">{destination.name}</p>
            <p className="destination-list-icon mt-1 text-[19px] font-semibold">{destinationDistance(destination)}</p>
          </div>
        </div>;
      })}
      <div className="absolute" style={{ left: cx, top: cy, transform: "translate(-50%, -50%)" }}>
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-burgundy-ink shadow-xl ring-4 ring-gold/40"><img src={IMG.centralMaximaLogo} alt="Central Maxima" className="h-12 w-9 object-contain" /></span>
      </div>
    </div>
    <p className="absolute bottom-[128px] left-24 right-24 text-center slide-chrome text-wine-ink/60">Approx. road distances from the project pin · ~ route may vary · distance rings to scale; directions illustrative.</p>
    <PageFooter page={5} />
  </div>;
}

function NearbyDestinationsListSlide() {
  const columns = [DISTANCE_SORTED_DESTINATIONS.slice(0, 6), DISTANCE_SORTED_DESTINATIONS.slice(6, 12), DISTANCE_SORTED_DESTINATIONS.slice(12)];
  return <div className="slide-content bg-cream text-wine-ink">
    <div className="absolute left-24 top-14">
      <Kicker tone="wine">Everything within reach · full list</Kicker>
      <h2 className="slide-title mt-4 text-burgundy">Everyday essentials, by distance.</h2>
    </div>
    <div className="absolute right-24 top-16 flex items-baseline gap-4 text-burgundy"><span className="font-display text-[72px] font-semibold leading-none">{DISTANCE_SORTED_DESTINATIONS.length}</span><span className="slide-chrome uppercase tracking-[0.16em]">Destinations</span></div>
    <div className="absolute left-24 right-24 top-[290px] grid grid-cols-3 gap-x-12">
      {columns.map((column, columnIndex) => <div key={columnIndex}>
        {column.map((destination, rowIndex) => {
          const Icon = destinationIcon(destination.category);
          const rank = columnIndex * 6 + rowIndex + 1;
          return <div key={destination.name} data-category={destination.category} className="destination-marker grid h-[91px] grid-cols-[30px_46px_minmax(0,1fr)_auto] items-center gap-3 border-b border-gold/35">
            <span className="slide-chrome text-wine-ink/45">{String(rank).padStart(2, "0")}</span>
            <span className="destination-icon flex h-10 w-10 items-center justify-center rounded-full"><Icon size={19} /></span>
            <div className="min-w-0"><p className="text-[22px] font-medium leading-[1.15]">{destination.name}</p><p className="destination-list-icon mt-1 text-[15px] uppercase tracking-[0.12em]">{destination.category}</p></div>
            <span className="whitespace-nowrap text-[24px] font-semibold text-burgundy">{destinationDistance(destination)}</span>
          </div>;
        })}
      </div>)}
    </div>
    <p className="absolute bottom-[135px] left-24 slide-chrome text-wine-ink/60">Nearest to farthest · approximate road distance from Central Maxima.</p>
    <PageFooter page={6} />
  </div>;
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
          <div className="mt-7 space-y-4">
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
          <p className="slide-caption mt-4 max-w-[700px] text-wine-ink/55">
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

            <div className="mt-7 grid grid-cols-3 gap-5">
              {(Object.keys(UNIT_CONFIG) as UnitType[]).map((type) => (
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

function CompetitionSlide() {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <DiscussionHeader
        chapter="COMPETITION · SHILPHATA"
        title="Same road, six choices"
        subtitle="Central Maxima and five competitors — pricing, possession and each side’s strengths."
      />
      <div className="absolute left-24 top-[300px] w-[900px]">
        <table className="w-full border-collapse text-left">
          <thead><tr className="bg-burgundy text-cream">{["Competitor", "Published price", "Possession", "Their edge"].map((h) => <th key={h} className="px-4 py-3 slide-chrome font-semibold">{h}</th>)}</tr></thead>
          <tbody>{COMPETITORS.map((c) => <tr key={c.name} className="border-b border-gold/40 odd:bg-white/60">
            <td className="px-4 py-[14px] font-semibold text-burgundy" style={{ fontSize: 21 }}>{c.name}</td>
            <td className="px-4 py-[14px]" style={{ fontSize: 19 }}>{c.price}</td>
            <td className="px-4 py-[14px] whitespace-nowrap" style={{ fontSize: 19 }}>{c.possession}</td>
            <td className="px-4 py-[14px] text-wine-ink/80" style={{ fontSize: 19 }}>{c.edge}</td>
          </tr>)}</tbody>
        </table>
        <p className="mt-4 text-wine-ink/60" style={{ fontSize: 17 }}>Rival quotes are public, mostly carpet area, excluding charges — not like-for-like. Central Maxima figures indicative.</p>
      </div>
      <div className="absolute right-24 top-[300px] w-[760px] space-y-5">
        <div className="bg-burgundy-ink px-7 py-5 text-cream">
          <p className="slide-kicker text-gold">Our edge — sell this first</p>
          <ul className="mt-3 space-y-2">{OUR_EDGE.map((e) => <li key={e} className="flex gap-3" style={{ fontSize: 21 }}><span className="text-gold">✦</span>{e}</li>)}</ul>
        </div>
        <div className="border-l-4 border-gold bg-white/70 px-7 py-4">
          <p className="slide-kicker text-burgundy">Their edge — accept, don't deny</p>
          <ul className="mt-2 space-y-1">{THEIR_EDGE.map((e) => <li key={e} style={{ fontSize: 19 }}>— {e}</li>)}</ul>
        </div>
      </div>
      <PageFooter page={11} />
    </div>
  );
}

function SalesStrategySlide() {

  return (
    <div className="slide-content bg-cream text-wine-ink">
      <DiscussionHeader
        chapter="03 / 07 · SALES STRATEGY"
        title="A measured release, with room to grow"
        subtitle="Jan 2027 to Jan 2028 — the rate rises by ₹500 per sq ft at each 35-unit step."
      />
      <div className="absolute left-24 right-24 top-[300px]">
        <div className="grid grid-cols-5 gap-5">
          {SALES_BATCHES.map((batch, i) => (
            <div key={batch.label} className="min-h-[245px] border-t-4 border-gold bg-white/70 px-6 py-7 shadow-sm">
              <p className="slide-caption text-wine-ink/55">STEP {String(i + 1).padStart(2, "0")}</p>
              <p className="slide-caption mt-2 font-semibold text-burgundy">{batch.period}</p>
              <p className="slide-body mt-5 text-wine-ink">{batch.label}</p>
              <p className="slide-subtitle mt-5 text-burgundy">₹{batch.rate.toLocaleString("en-IN")}</p>
              <p className="slide-caption mt-1 text-wine-ink/60">per sq ft</p>
            </div>
          ))}
        </div>

      </div>
      <PageFooter page={11} />
    </div>
  );
}

function BookingEngineSlide() {
  const icons = [Users, Megaphone, Target];
  return <div className="slide-content bg-cream text-wine-ink">
    <div className="absolute left-24 top-16 right-[550px]">
      <Kicker tone="wine">Developer discussion · sales execution</Kicker>
      <h2 className="slide-title mt-5 text-burgundy">How we will build 35 bookings</h2>
      <p className="slide-caption mt-5 text-wine-ink/70">Channel-led reach, always-on digital and a disciplined conversion engine.</p>
    </div>
    <div className="absolute right-24 top-16 flex items-center gap-7 border-l border-gold pl-10">
      <p className="font-display text-[112px] leading-none text-burgundy">{BOOKING_ENGINE.monthlyTarget}</p>
      <p className="slide-caption text-wine-ink">Bookings / month<br/><span className="text-burgundy">Proposed target</span></p>
    </div>
    <div className="absolute left-24 right-24 top-[320px] grid grid-cols-3 gap-12">
      {BOOKING_ENGINE.pillars.map((pillar, i) => {
        const Icon = icons[i] ?? Target;
        return <div key={pillar.title} className="relative h-[530px] border-t-4 border-gold pt-6">
          <div className="flex items-center gap-4 text-burgundy"><Icon size={38}/><p className="slide-kicker">0{i + 1} · {pillar.title}</p></div>
          <p className={`mt-7 font-display leading-none text-burgundy ${i === 2 ? "text-[52px]" : "text-[76px]"}`}>{pillar.metric}</p>
          <p className="slide-caption mt-3 text-wine-ink/65">{pillar.label}</p>
          <ul className="mt-6 space-y-4">{pillar.points.map(point => <li key={point} className="flex gap-4 text-[24px] leading-snug"><span className="text-gold">—</span><span>{point}</span></li>)}</ul>
          <p className="absolute bottom-0 left-0 right-0 h-[62px] border-t border-gold/40 pt-4 text-[21px] text-burgundy">{pillar.kpi}</p>
        </div>;
      })}
    </div>
    <div className="absolute left-24 right-24 top-[885px] flex items-center gap-12 border-t border-gold/50 pt-6">
      <div className="flex shrink-0 items-center gap-4 text-burgundy">{BOOKING_ENGINE.loop.map((step, i) => <span key={step} className="flex items-center gap-4 text-[25px] font-semibold">{step}{i < 3 && <ArrowRight size={23} className="text-gold"/>}</span>)}</div>
      <p className="text-[21px] leading-snug text-wine-ink/75">{BOOKING_ENGINE.review}</p>
    </div>
    <p className="absolute bottom-[74px] left-[220px] right-[410px] text-[18px] text-wine-ink/60">{BOOKING_ENGINE.qualification}</p>
    <PageFooter page={15}/>
  </div>;
}

function MarketingPartnersSlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute inset-y-0 left-0 w-[45%]">
        <img src={IMG.channelPartners} alt="Property marketing and channel partner meeting" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-burgundy-ink/10 via-burgundy-ink/35 to-burgundy-ink" />
      </div>
      <div className="absolute left-[49%] right-24 top-14">
        <Kicker>Developer discussion</Kicker>
        <p className="slide-caption mt-3 text-cream/55">03 / 06 · MARKETING &amp; CHANNEL PARTNERS</p>
        <h2 className="slide-title mt-5 text-cream">Build reach, align the spend</h2>
      </div>
      <div className="absolute left-[49%] right-24 top-[290px] grid grid-cols-2 gap-12">
        <div>
          <p className="slide-kicker mb-6 text-gold-bright">Proposed channels</p>
          <ListRows items={MARKETING_CHANNELS} dark />
        </div>
        <div className="border-l border-gold/40 pl-10">
          <p className="slide-kicker mb-6 text-gold-bright">For developer alignment</p>
          <div className="space-y-6">
            <div>
              <p className="slide-body-lg text-cream">Marketing spend</p>
              <p className="slide-caption mt-2 text-cream/65">To be aligned to actuals / approved budget</p>
            </div>
            <div>
              <p className="slide-body-lg text-cream">Channel partner brokerage</p>
              <p className="slide-caption mt-2 text-cream/65">As per the developer’s plan; amount to confirm</p>
            </div>
            <div>
              <p className="slide-body-lg text-cream">Offline arrangements</p>
              <p className="slide-caption mt-2 text-cream/65">Hoardings, kiosks and print materials to be discussed</p>
            </div>
          </div>
        </div>
      </div>
      <PageFooter page={12} dark />
    </div>
  );
}

function TeamCommercialSlide() {
  const teams = [{ title: "First 35 units", rows: INITIAL_TEAM_ROLES }, { title: "From unit 36", rows: TEAM_ROLES_AFTER_36 }];
  const cell = "px-5 py-3 slide-body";
  return <div className="slide-content bg-cream text-wine-ink">
    <DiscussionHeader chapter="04 / 06 · TEAM DEPLOYMENT" title="Scale the team with the sales milestone" subtitle="Proposed staffing for the initial release and the next phase." />
    <div className="absolute left-24 right-24 top-[280px] grid grid-cols-2 gap-16">
      {teams.map((team) => <div key={team.title}><Kicker tone="wine">{team.title}</Kicker><table className="mt-5 w-full text-left"><thead className="bg-burgundy-ink text-cream"><tr><th className="px-5 py-3 slide-caption font-medium">Role</th><th className="px-5 py-3 slide-caption font-medium text-right">People</th></tr></thead><tbody>{team.rows.map((item) => <tr key={item.role} className="border-b border-gold/40"><td className={cell}>{item.role}</td><td className={`${cell} font-semibold text-right text-burgundy`}>{item.count}</td></tr>)}</tbody></table></div>)}
    </div>
    <div className="absolute left-24 right-24 top-[738px]">
      <table aria-label="Shared team deployment" className="w-full table-fixed text-left">
        <colgroup><col className="w-1/2"/><col className="w-1/4"/><col className="w-1/4"/></colgroup>
        <tbody>{COMMON_TEAM_ROLES.map((item) => <tr key={item.role} className="border-t border-gold/40"><th scope="row" className="px-5 py-3 slide-body font-normal text-burgundy">{item.role}</th><td colSpan={2} className="border-l border-gold/40 bg-gold/10 px-5 py-3 text-center slide-body font-semibold text-burgundy">{item.count}</td></tr>)}</tbody>
      </table>
    </div>
    <PageFooter page={13} />
  </div>;
}

function RequirementsSupportSlide() {
  return (
    <div className="slide-content bg-cream text-wine-ink">
      <div className="absolute right-0 top-0 h-full w-[38%]">
        <img src={IMG.salesOffice} alt="Illustrative real estate sales office" className="h-full w-full object-cover object-top" />
        <div className="absolute inset-0 bg-gradient-to-r from-cream via-cream/30 to-transparent" />
      </div>
      <div className="absolute left-0 top-0 w-[65%]">
        <DiscussionHeader
          chapter="05 / 06 · THE MAXIMA EXPERIENCE CENTRE"
          title="Set the team up to execute"
          subtitle="Site office, hospitality and visibility support to align before launch."
        />
      </div>
      <div className="absolute bottom-32 left-24 top-[330px] w-[58%]">
        <ListRows items={SITE_SUPPORT_ITEMS} />
      </div>
      <PageFooter page={14} />
    </div>
  );
}

function RolesResponsibilitiesSlide() {
  return (
    <div className="slide-content bg-burgundy-ink text-cream">
      <div className="absolute inset-0 opacity-25">
        <img src={IMG.handshake} alt="Business partnership handshake" className="h-full w-full object-cover" />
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
            <p className="slide-body-lg text-wine-ink">Shilphata</p>
            <p className="slide-page text-wine-ink/70">RERA Certificate Approved</p>
          </div>
        </Reveal>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-20 flex h-48 items-center justify-between gap-12 bg-burgundy-ink/85 px-24 text-cream">
        <div className="flex min-w-0 items-center gap-10 pb-2">
          <img src={IMG.centralMaximaLogo} alt="Central Maxima" className="h-[132px] w-auto shrink-0 object-contain" />
          <p className="slide-page max-w-[900px] text-cream/65" style={{ whiteSpace: "normal" }}>{DISCLAIMER}</p>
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
  { id: "skyline-opening", title: "Skyline Presents", Component: SkylineOpeningSlide },
  { id: "cover", title: "Central Maxima", Component: CoverSlide },
  { id: "vision", title: "One Address. Multiple Possibilities.", Component: VisionSlide },
  { id: "connectivity", title: "At the Shil–Thane Crossroads", Component: ConnectivitySlide },
  { id: "nearby", title: "Everyday Destinations", Component: NearbyDestinationsSlide },
  { id: "nearby-list", title: "Everyday Destinations · Full List", Component: NearbyDestinationsListSlide },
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
  { id: "discussion-competition", title: "Competition · Shilphata Benchmark", Component: CompetitionSlide },
  { id: "discussion-sales", title: "Sales Strategy · Price Steps", Component: SalesStrategySlide },
  { id: "discussion-bookings", title: "How We Will Build 35 Bookings", Component: BookingEngineSlide },
  { id: "discussion-marketing", title: "Marketing & Channel Partners", Component: MarketingPartnersSlide },
  { id: "discussion-team", title: "Team Deployment", Component: TeamCommercialSlide },
  { id: "discussion-support", title: "Requirements & Site Support", Component: RequirementsSupportSlide },
  { id: "discussion-roles", title: "Proposed Roles & Responsibilities", Component: RolesResponsibilitiesSlide },
  { id: "gallery", title: "Life, Elevated", Component: GallerySlide },
  { id: "closing", title: "Make Your Next Move Central", Component: ClosingSlide },
];
