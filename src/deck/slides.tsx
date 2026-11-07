import type { ReactNode } from "react";
import { useCountUp } from "@/deck/ScaledSlide";
import {
  AMENITIES,
  DISCLAIMER,
  HOME_FEATURES,
  IMG,
  RETAIL_POINTS,
  TRAVEL_TIMES,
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
      <span className="slide-page">{String(page).padStart(2, "0")} / 11</span>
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
      <div className="absolute left-24 top-1/2 -translate-y-1/2 max-w-[1100px]">
        <Reveal delay={0.15}>
          <Kicker>Shil–Mumbra · Residential &amp; Retail</Kicker>
        </Reveal>
        <Reveal delay={0.35}>
          <h1 className="slide-title-lg mt-8 text-cream">CENTRAL MAXIMA</h1>
        </Reveal>
        <Reveal delay={0.55}>
          <p className="slide-subtitle mt-4 font-display italic font-semibold text-gold-bright">
            Live the Upgrade.
          </p>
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
      <Reveal delay={1.05} className="absolute bottom-12 left-24">
        <p className="slide-caption text-cream/55">Shilphata, Navi Mumbai · Grade A Destination</p>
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
      <PageFooter page={10} dark />
    </div>
  );
}

/* ---------- 11 · Closing ---------- */

function ClosingSlide() {
  return (
    <div className="slide-content bg-burgundy text-cream">
      <div
        className="absolute inset-0 opacity-30 pointer-events-none"
        style={{ backgroundImage: `url(${IMG.goldTexture})`, backgroundSize: "cover" }}
      />
      <div className="absolute inset-y-0 right-0 bottom-40 w-[52%] shine">
        <img
          src={IMG.towerBurgundy}
          alt="Central Maxima tower"
          className="kb-slow kb h-full w-full object-cover"
        />
      </div>
      <div className="absolute inset-y-0 left-0 z-10 w-[48%] bg-burgundy px-24 pb-40 flex flex-col justify-center">
        <Reveal x delay={0.15}>
          <Kicker>Make Your Next Move</Kicker>
        </Reveal>
        <Reveal x delay={0.3}>
          <h2 className="slide-title-lg mt-6 text-cream">
            Make your next move <span className="gold-shimmer font-display italic">Central</span>
          </h2>
        </Reveal>
        <Reveal x delay={0.5}>
          <p className="slide-body-lg mt-8 max-w-[640px] text-cream/85">
            Experience excellence today. A home at the most connected address in the region awaits.
          </p>
        </Reveal>
        <Reveal x delay={0.7}>
          <div className="mt-10 space-y-5">
            <div>
              <p className="slide-kicker text-gold text-[16px]">Address</p>
              <p className="slide-body-lg text-cream mt-1">Shilphata, Navi Mumbai</p>
            </div>
            <div>
              <p className="slide-kicker text-gold text-[16px]">Project Status</p>
              <p className="slide-body-lg text-cream mt-1">RERA Certificate Approved</p>
            </div>
          </div>
        </Reveal>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-20 flex h-40 items-center justify-between border-t border-gold/35 bg-burgundy-deep px-24">
        <div className="max-w-[1160px] pr-12">
          <p className="slide-caption text-cream/65">{DISCLAIMER}</p>
          <p className="slide-page mt-3 text-gold/80">11 / 11</p>
        </div>
        <div className="flex h-28 w-[330px] shrink-0 items-center justify-center rounded-sm border border-gold/30 bg-burgundy-ink/70 px-5 py-3">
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
  { id: "gallery", title: "Life, Elevated", Component: GallerySlide },
  { id: "closing", title: "Make Your Next Move Central", Component: ClosingSlide },
];
