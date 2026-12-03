// Builds the PPTX download from the same content as the web deck,
// then injects a slow fade transition on every slide.
import JSZip from "jszip";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ShoppingCart, GraduationCap, Hospital, TrainFront, Plane } from "lucide-react";
import {
  AMENITIES,
  DISTANCE_SORTED_DESTINATIONS,
  NEARBY_DESTINATIONS, FUTURE_LINKS, COMPETITORS, OUR_EDGE, THEIR_EDGE, BOOKING_ENGINE, travelValue, SALES_BATCHES, COMMON_TEAM_ROLES, INITIAL_TEAM_ROLES, TEAM_ROLES_AFTER_36, MARKETING_CHANNELS, SITE_SUPPORT_ITEMS, SKYLINE_PROPOSED_ROLES, DEVELOPER_ALIGNMENT_ITEMS, UNIT_CONFIG, DEFAULT_RATE_PER_SQFT, TOTAL_UNITS, calculateUnitQuote,
  DISCLAIMER,
  HOME_FEATURES,
  IMG,
  RETAIL_POINTS,
  TRAVEL_TIMES,
} from "@/deck/data";

const C = {
  burgundy: "6E2639",
  deep: "4E1622",
  ink: "2C101A",
  cream: "FCFBF8",
  gold: "C9A06A",
  goldBright: "E4C99A",
  wineInk: "3A2028",
};

const W = 13.333;
const H = 7.5;

async function toDataUrl(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result as string);
      fr.onerror = () => resolve(undefined as unknown as string);
      fr.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

function bg(slide: { background?: unknown; addImage: (o: object) => void }, data?: string) {
  if (data) {
    slide.addImage({ data, x: 0, y: 0, w: W, h: H });
  }
}

function overlay(slide: { addShape: (t: "rect", o: object) => void }, color: string, transparency = 30) {
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: W,
    h: H,
    fill: { color, transparency },
  });
}

export async function exportPptx(): Promise<Blob> {
  const [{ default: PptxGenJS }] = await Promise.all([import("pptxgenjs")]);
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: "CM169", width: W, height: H });
  pptx.layout = "CM169";
  pptx.title = "Central Maxima — Live the Upgrade";
  pptx.theme = { headFontFace: "Georgia", bodyFontFace: "Aptos" };

  // Pre-fetch every image used by the deck so it embeds offline.
  const urls = [
    IMG.cinematicDuskHero, IMG.towerDay, IMG.duskCity, IMG.interiorIso1,
    IMG.interiorIso2, IMG.interiorIso3, IMG.gym, IMG.kidsPlay,
    IMG.tableTennis, IMG.retail, IMG.plan1bhk1, IMG.plan1bhk2,
    IMG.plan2bhk1, IMG.plan2bhk2, IMG.towerBurgundy, IMG.closingTower, IMG.towerGoldPortrait,
    IMG.aerial, IMG.heroSunset, IMG.goldTexture, IMG.skylineLogo,
    IMG.centralMaximaLogo, IMG.skylineOpening, IMG.channelPartners, IMG.salesOffice, IMG.handshake, IMG.regionMap,
  ];
  const imgs: Record<string, string | undefined> = {};
  await Promise.all(urls.map(async (u) => { imgs[u] = await toDataUrl(u); }));

  const slides: ReturnType<typeof pptx.addSlide>[] = [];
  const add = () => {
    const slide = pptx.addSlide();
    slides.push(slide);
    return slide;
  };
  const T = (
    slide: ReturnType<typeof add>,
    text: string,
    o: Record<string, unknown>,
  ) =>
    slide.addText(text, {
      fontFace: o["fontFace"]
        ? (o["fontFace"] as string)
        : typeof o["fontSize"] === "number" && o["fontSize"] >= 28
          ? "Georgia"
          : "Aptos",
      ...o,
    } as never);

  /* Skyline opening */
  {
    const s = add();
    bg(s, imgs[IMG.skylineOpening]); overlay(s, C.ink, 40);
    const logo = imgs[IMG.skylineLogo];
    if (logo) s.addImage({ data: logo, x: 3.75, y: 2.3, w: 5.83, h: 1.95 });
    T(s, "PRESENTS", { x: 3.8, y: 4.7, w: 5.7, h: 0.4, fontSize: 16, color: C.goldBright, align: "center" });
  }

  /* 01 · Cover */
  {
    const s = add();
    bg(s, imgs[IMG.cinematicDuskHero]);
    overlay(s, C.ink, 45);
    { const image = imgs[IMG.centralMaximaLogo]; if (image) s.addImage({ data: image, x: 5.6255, y: 1.5595, w: 2.079, h: 3.091, sizing: { type: "contain", w: 2.079, h: 3.091 } }); }
    T(s, "Live the Upgrade.", { x: 2.7, y: 4.75, w: 7.93, h: 0.7, fontSize: 30, italic: true, color: C.goldBright, align: "center" });
    T(s, "Shilphata", { x: 2.2, y: 6.7, w: 8.95, h: 0.4, fontSize: 13, color: C.cream, transparency: 20, align: "center" });
  }

  /* 02 · Vision */
  {
    const s = add();
    s.background = { color: C.cream };
    T(s, "THE STRUCTURE", { x: 0.7, y: 1.1, w: 5, h: 0.4, fontSize: 12, color: C.burgundy, charSpacing: 4, bold: true });
    T(s, "One address. Multiple possibilities.", { x: 0.65, y: 1.5, w: 6.5, h: 1.5, fontSize: 40, color: C.burgundy, bold: true });
    T(s, "A landmark of excellence, thoughtfully crafted for discerning professionals and forward-thinking families — a Grade A destination in the emerging hub of Shil–Mumbra that empowers every ambition.", { x: 0.7, y: 3.1, w: 6.2, h: 1.8, fontSize: 16, color: C.wineInk });
    const stats: [string, string][] = [["2", "Magnificent Towers"], ["1RK, 1 & 2 BHK", "Homes"], ["Retail", "Commercial Spaces"], ["Jodi", "Flat Options"]];
    stats.forEach(([v, l], i) => {
      const x = 0.7 + (i % 2) * 3.2, y = 5.0 + Math.floor(i / 2) * 1.0;
      T(s, v, { x, y, w: 3.0, h: 0.45, fontSize: i === 1 ? 22 : 26, color: C.burgundy, bold: true, margin: 0 });
      T(s, l.toUpperCase(), { x, y: y + 0.5, w: 3.0, h: 0.3, fontSize: 10, color: C.wineInk, margin: 0 });
    });
    const towerData = imgs[IMG.towerDay];
    if (towerData) {
      const image = new Image(); image.src = towerData; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = 820; canvas.height = 820;
      const context = canvas.getContext("2d");
      if (context) {
        const scale = Math.max(canvas.width / image.width, canvas.height / image.height) * 1.12;
        const width = image.width * scale, height = image.height * scale;
        context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        s.addImage({ data: canvas.toDataURL("image/png"), x: 7.4, y: 0.903, w: 5.7, h: 5.694 });
      }
    }
  }

  /* 03 · Connectivity */
  {
    const s = add();
    s.background = { color: C.ink };
    { const image = imgs[IMG.regionMap]; if (image) s.addImage({ data: image, x: 7.5, y: 0.5, w: 5.3, h: 6.5 }); }
    s.addShape("rect", { x: 9.0, y: 3.0, w: 1.45, h: 0.62, fill: { color: C.ink }, line: { color: C.ink } });
    { const image = imgs[IMG.centralMaximaLogo]; if (image) s.addImage({ data: image, x: 9.52, y: 3.03, w: 0.4, h: 0.56, sizing: { type: "contain", w: 0.4, h: 0.56 } }); }
    T(s, "REGIONAL GROWTH CORRIDOR", { x: 0.7, y: 1.0, w: 6, h: 0.4, fontSize: 12, color: C.gold, charSpacing: 4, bold: true });
    T(s, "At the Shil–Thane crossroads", { x: 0.65, y: 1.4, w: 7, h: 1.0, fontSize: 38, color: C.cream, bold: true });
    TRAVEL_TIMES.forEach((t, i) => {
      const y = 2.35 + i * 0.52;
      T(s, t.place, { x: 0.7, y, w: 4.6, h: 0.48, fontSize: 16, color: C.cream, valign: "middle" });
      const v = travelValue(t);
      T(s, `${v.value} ${v.unit}`, { x: 5.3, y, w: 1.8, h: 0.48, fontSize: 20, color: C.goldBright, bold: true, align: "right", valign: "middle" });
    });
    T(s, "Future links: " + FUTURE_LINKS.map((f) => `${f.name} (${f.status.toLowerCase()})`).join(" · ") + ". Brochure travel times are indicative. © OpenStreetMap contributors.", { x: 0.7, y: 6.15, w: 6.4, h: 0.95, fontSize: 12, color: C.cream, transparency: 20 });
  }

  const categoryIcons: Record<string, string> = {};
  const categoryColors: Record<string, string> = {};
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = 1; colorCanvas.height = 1;
  const colorContext = colorCanvas.getContext("2d");
  const tokens = getComputedStyle(document.documentElement);
  for (const category of ["Shopping", "Education", "Healthcare", "Rail", "Airport"]) {
    if (!colorContext) continue;
    colorContext.fillStyle = tokens.getPropertyValue(`--map-${category.toLowerCase()}`).trim();
    colorContext.fillRect(0, 0, 1, 1);
    categoryColors[category] = Array.from(colorContext.getImageData(0, 0, 1, 1).data).slice(0, 3).map((value) => value.toString(16).padStart(2, "0")).join("");
  }
  await Promise.all(Object.entries({ Shopping: ShoppingCart, Education: GraduationCap, Healthcare: Hospital, Rail: TrainFront, Airport: Plane }).map(async ([category, Icon]) => {
    const svg = renderToStaticMarkup(createElement(Icon, { size: 64, color: `#${C.cream}`, strokeWidth: 2 }));
    const image = new Image();
    image.src = `data:image/svg+xml;base64,${btoa(svg)}`;
    await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = 64; canvas.height = 64;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0);
    categoryIcons[category] = canvas.toDataURL("image/png");
  }));
  const distanceLabel = (destination: (typeof NEARBY_DESTINATIONS)[number]) => `${"approx" in destination ? "~" : ""}${destination.km} km`;

  /* Everything within reach · named radial map */
  {
    const s = add(); s.background = { color: C.cream };
    T(s, "AROUND CENTRAL MAXIMA", { x: 0.7, y: 0.42, w: 5.8, h: 0.28, fontSize: 11, color: C.burgundy, bold: true, charSpacing: 3, margin: 0 });
    T(s, "Everything, within reach.", { x: 0.65, y: 0.72, w: 7.2, h: 0.65, fontSize: 34, color: C.burgundy, bold: true, margin: 0 });
    ["Shopping", "Education", "Healthcare", "Rail"].forEach((category, i) => {
      const x = 7.8 + i * 1.25;
      const color = categoryColors[category] ?? C.burgundy;
      s.addShape("ellipse", { x, y: 0.48, w: 0.2, h: 0.2, fill: { color }, line: { color } });
      const icon = categoryIcons[category]; if (icon) s.addImage({ data: icon, x: x + 0.03, y: 0.51, w: 0.14, h: 0.14 });
      T(s, category, { x: x + 0.25, y: 0.45, w: 1, h: 0.25, fontSize: 9, color: C.wineInk, margin: 0 });
    });
    const airport = NEARBY_DESTINATIONS.find((destination) => destination.category === "Airport");
    if (airport) T(s, `${airport.name}  ${distanceLabel(airport)}`, { x: 8.4, y: 1.1, w: 4.2, h: 0.3, fontSize: 11, color: categoryColors["Airport"] ?? C.burgundy, bold: true, align: "right", margin: 0 });
    const cx = 6.666, cy = 4.05, radius = 1.85;
    const within = NEARBY_DESTINATIONS.filter((destination) => destination.km <= 15);
    const leftLabels = within.filter((destination) => Math.cos(destination.angle * Math.PI / 180) < 0).sort((a, b) => Math.sin(a.angle * Math.PI / 180) - Math.sin(b.angle * Math.PI / 180));
    const rightLabels = within.filter((destination) => Math.cos(destination.angle * Math.PI / 180) >= 0).sort((a, b) => Math.sin(a.angle * Math.PI / 180) - Math.sin(b.angle * Math.PI / 180));
    const labelPositions = new Map<string, { x: number; y: number }>();
    leftLabels.forEach((destination, index) => labelPositions.set(destination.name, { x: 2.35, y: 1.85 + index * 0.58 }));
    rightLabels.forEach((destination, index) => labelPositions.set(destination.name, { x: 10.85, y: 1.85 + index * 0.58 }));
    [5, 10, 15].forEach((km) => {
      const r = (km / 15) * radius;
      s.addShape("ellipse", { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, fill: { color: C.cream, transparency: 100 }, line: { color: C.gold, width: 1, dashType: "dash" } });
      T(s, `${km} km`, { x: cx + 0.06, y: cy - r - 0.22, w: 0.55, h: 0.2, fontSize: 8.5, color: C.burgundy, margin: 0 });
    });
    within.forEach((destination) => {
      const angle = (destination.angle * Math.PI) / 180;
      const markerRadius = (destination.km / 15) * radius;
      const x = cx + markerRadius * Math.cos(angle), y = cy + markerRadius * Math.sin(angle);
      const label = labelPositions.get(destination.name);
      if (!label) return;
      const right = Math.cos(angle) >= 0;
      const color = categoryColors[destination.category] ?? C.burgundy;
      s.addShape("line", { x: Math.min(x, label.x), y: Math.min(y, label.y), w: Math.abs(label.x - x), h: Math.abs(label.y - y), flipH: (label.x - x) * (label.y - y) < 0, line: { color, width: 0.7, transparency: 65 } });
      s.addShape("ellipse", { x: x - 0.13, y: y - 0.13, w: 0.26, h: 0.26, fill: { color }, line: { color: C.cream, width: 1 } });
      const icon = categoryIcons[destination.category]; if (icon) s.addImage({ data: icon, x: x - 0.08, y: y - 0.08, w: 0.16, h: 0.16 });
      const textX = right ? label.x + 0.1 : label.x - 1.8;
      const align = right ? "left" : "right";
      T(s, destination.name, { x: textX, y: label.y - 0.22, w: 1.7, h: 0.25, fontSize: 10, color: C.wineInk, align, margin: 0, fit: "shrink" });
      T(s, distanceLabel(destination), { x: textX, y: label.y + 0.04, w: 1.7, h: 0.2, fontSize: 10, color, bold: true, align, margin: 0 });
    });
    s.addShape("ellipse", { x: cx - 0.26, y: cy - 0.26, w: 0.52, h: 0.52, fill: { color: C.ink }, line: { color: C.gold, width: 2 } });
    const projectLogo = imgs[IMG.centralMaximaLogo]; if (projectLogo) s.addImage({ data: projectLogo, x: cx - 0.12, y: cy - 0.2, w: 0.24, h: 0.36 });
    T(s, "Approx. road distances · ~ route may vary · rings to scale; directions illustrative.", { x: 2.2, y: 6.58, w: 8.9, h: 0.2, fontSize: 8.5, color: C.wineInk, align: "center", margin: 0 });
  }

  /* Everything within reach · complete distance-sorted list */
  {
    const s = add(); s.background = { color: C.cream };
    T(s, "EVERYTHING WITHIN REACH · FULL LIST", { x: 0.7, y: 0.45, w: 7.2, h: 0.3, fontSize: 11, color: C.burgundy, bold: true, charSpacing: 2, margin: 0 });
    T(s, "Everyday essentials, by distance.", { x: 0.65, y: 0.85, w: 9.6, h: 0.7, fontSize: 34, color: C.burgundy, bold: true, margin: 0 });
    T(s, String(DISTANCE_SORTED_DESTINATIONS.length), { x: 10.7, y: 0.55, w: 1, h: 0.7, fontSize: 42, color: C.burgundy, bold: true, align: "right", margin: 0 });
    T(s, "DESTINATIONS", { x: 11.8, y: 0.9, w: 0.9, h: 0.25, fontSize: 9, color: C.wineInk, margin: 0 });
    const columns = [DISTANCE_SORTED_DESTINATIONS.slice(0, 6), DISTANCE_SORTED_DESTINATIONS.slice(6, 12), DISTANCE_SORTED_DESTINATIONS.slice(12)];
    columns.forEach((column, columnIndex) => column.forEach((destination, rowIndex) => {
      const x = 0.7 + columnIndex * 4.12, y = 1.95 + rowIndex * 0.73;
      const color = categoryColors[destination.category] ?? C.burgundy;
      T(s, String(columnIndex * 6 + rowIndex + 1).padStart(2, "0"), { x, y: y + 0.12, w: 0.28, h: 0.25, fontSize: 9, color: C.wineInk, transparency: 35, margin: 0 });
      s.addShape("ellipse", { x: x + 0.35, y: y + 0.08, w: 0.3, h: 0.3, fill: { color }, line: { color } });
      const icon = categoryIcons[destination.category]; if (icon) s.addImage({ data: icon, x: x + 0.41, y: y + 0.14, w: 0.18, h: 0.18 });
      T(s, destination.name, { x: x + 0.75, y, w: 2.25, h: 0.3, fontSize: 11.5, color: C.wineInk, margin: 0, fit: "shrink" });
      T(s, destination.category.toUpperCase(), { x: x + 0.75, y: y + 0.32, w: 2.1, h: 0.2, fontSize: 8, color, margin: 0, charSpacing: 1 });
      T(s, distanceLabel(destination), { x: x + 3.0, y: y + 0.1, w: 0.85, h: 0.28, fontSize: 12, color: C.burgundy, bold: true, align: "right", margin: 0 });
      s.addShape("line", { x, y: y + 0.61, w: 3.85, h: 0, line: { color: C.gold, width: 0.5, transparency: 45 } });
    }));
    T(s, "Nearest to farthest · approximate road distance from Central Maxima.", { x: 0.7, y: 6.45, w: 8.5, h: 0.25, fontSize: 9, color: C.wineInk, margin: 0 });
  }

  /* 04 · Homes */
  {
    const s = add();
    s.background = { color: C.cream };
    T(s, "RESIDENCES", { x: 0.7, y: 0.6, w: 5, h: 0.4, fontSize: 12, color: C.burgundy, charSpacing: 4, bold: true });
    T(s, "Room for the way you live", { x: 0.65, y: 1.0, w: 10, h: 0.9, fontSize: 34, color: C.burgundy, bold: true });
    const cards = [
      { t: "Efficient 1BHK", d: "Smartly designed spaces that maximise utility without compromising on comfort.", pts: HOME_FEATURES.bhk1, img: IMG.interiorIso1 },
      { t: "Spacious 2BHK", d: "Ample room for growing families with well-defined private and social zones.", pts: HOME_FEATURES.bhk2, img: IMG.interiorIso2 },
    ];
    cards.forEach((c, i) => {
      const x = 0.7 + i * 6.3;
      { const image = imgs[c.img]; if (image) s.addImage({ data: image, x, y: 2.1, w: 5.8, h: 2.4, sizing: { type: "cover", w: 5.8, h: 2.4 } }); }
      T(s, c.t, { x, y: 4.65, w: 5.6, h: 0.6, fontSize: 24, color: C.burgundy, bold: true });
      T(s, c.d, { x, y: 5.25, w: 5.6, h: 0.8, fontSize: 12, color: C.wineInk });
      T(s, c.pts.map((p) => ({ text: p, options: { bullet: { characterCode: "2022" }, breakLine: true } })) as never, { x, y: 6.0, w: 5.6, h: 1.2, fontSize: 12, color: C.wineInk });
    });
  }

  /* 05/06 · Floor plans */
  const plans = [
    { page: 5, title: "Efficient 1BHK layouts", items: [[IMG.plan1bhk1, "1BHK · Unit Plan A"], [IMG.plan1bhk2, "1BHK · Unit Plan B"]] },
    { page: 6, title: "Spacious 2BHK layouts", items: [[IMG.plan2bhk1, "2BHK · Unit Plan A"], [IMG.plan2bhk2, "2BHK · Unit Plan B"]] },
  ];
  for (const pl of plans) {
    const s = add();
    s.background = { color: C.cream };
    T(s, "UNIT PLANS", { x: 0.7, y: 0.6, w: 5, h: 0.4, fontSize: 12, color: C.burgundy, charSpacing: 4, bold: true });
    T(s, pl.title, { x: 0.65, y: 1.0, w: 10, h: 0.9, fontSize: 34, color: C.burgundy, bold: true });
    pl.items.forEach((item, i) => {
      const [img, cap] = item as [string, string];
      const x = 0.7 + i * 6.3;
      { const image = imgs[img]; if (image) s.addImage({ data: image, x, y: 2.2, w: 5.8, h: 3.9, sizing: { type: "contain", w: 5.8, h: 3.9 } }); }
      s.addShape("rect", { x, y: 6.1, w: 5.8, h: 0.6, fill: { color: C.burgundy } });
      T(s, cap, { x, y: 6.1, w: 5.8, h: 0.6, fontSize: 13, color: C.cream, align: "center", valign: "middle", charSpacing: 2 });
    });
  }

  /* 07 · Amenities */
  {
    const s = add();
    s.background = { color: C.ink };
    const photos: [string, string][] = [[IMG.gym, "Hi-Tech Gymnasium"], [IMG.kidsPlay, "Kids Play Area"], [IMG.tableTennis, "Indoor Games"]];
    photos.forEach(([img, label], i) => {
      const x = 0.7 + i * 4.3;
      { const image = imgs[img]; if (image) s.addImage({ data: image, x, y: 1.6, w: 3.9, h: 3.6, sizing: { type: "cover", w: 3.9, h: 3.6 } }); }
      T(s, label, { x, y: 5.3, w: 3.9, h: 0.6, fontSize: 20, color: C.goldBright, bold: true, align: "center" });
    });
    T(s, "A BETTER RHYTHM TO EVERYDAY LIFE", { x: 0.7, y: 0.6, w: 12, h: 0.5, fontSize: 22, color: C.cream, bold: true, align: "center", charSpacing: 2 });
    T(s, AMENITIES.join("  ·  "), { x: 0.7, y: 6.3, w: 12, h: 0.5, fontSize: 12, color: C.cream, align: "center", charSpacing: 2 });
  }

  /* 08 · Retail */
  {
    const s = add();
    s.background = { color: C.deep };
    { const image = imgs[IMG.retail]; if (image) s.addImage({ data: image, x: 0, y: 0, w: 7.3, h: H, sizing: { type: "cover", w: 7.3, h: H } }); }
    T(s, "COMMERCIAL", { x: 7.8, y: 1.1, w: 5, h: 0.4, fontSize: 12, color: C.gold, charSpacing: 4, bold: true });
    T(s, "A place for business to be seen", { x: 7.75, y: 1.5, w: 5.3, h: 1.3, fontSize: 30, color: C.cream, bold: true });
    T(s, RETAIL_POINTS.map((p) => ({ text: p, options: { bullet: { characterCode: "2022" }, breakLine: true, color: C.cream } })) as never, { x: 7.8, y: 3.0, w: 5.2, h: 2.8, fontSize: 13, paraSpaceAfter: 8 });
    T(s, "Maximum Growth. Invest in the future.", { x: 7.8, y: 6.2, w: 5.2, h: 0.7, fontSize: 18, italic: true, color: C.goldBright });
  }

  /* 09 · Growth */
  {
    const s = add();
    s.background = { color: C.ink };
    { const image = imgs[IMG.goldTexture]; if (image) s.addImage({ data: image, x: 0, y: 0, w: W, h: H, sizing: { type: "cover", w: W, h: H }, transparency: 55 }); }
    T(s, "GRADE A DESTINATION · SHIL–MUMBRA", { x: 0.7, y: 2.2, w: 12, h: 0.5, fontSize: 13, color: C.gold, align: "center", charSpacing: 4, bold: true });
    T(s, "Maximum Growth.", { x: 0.7, y: 2.8, w: 12, h: 1.3, fontSize: 54, color: C.goldBright, bold: true, align: "center" });
    T(s, "Invest in the future.", { x: 0.7, y: 4.1, w: 12, h: 0.9, fontSize: 34, italic: true, color: C.cream, align: "center" });
    T(s, "Retail spaces at a high-traffic intersection — highly lucrative for investment, with reduced external noise and enhanced safety and security.", { x: 2.2, y: 6.1, w: 9, h: 1.0, fontSize: 13, color: C.cream, transparency: 25, align: "center" });
  }

  /* Nearby destinations and developer discussion: shared figures, static defaults. */
  const discussionHeading = (s: ReturnType<typeof add>, title: string, subtitle: string) => {
    T(s, title, { x: 0.7, y: 0.7, w: 12, h: 1.0, fontSize: 34, color: C.burgundy, bold: true });
    T(s, subtitle, { x: 0.7, y: 1.85, w: 12, h: 0.6, fontSize: 14, color: C.wineInk });
  };
  const rows = (s: ReturnType<typeof add>, items: readonly string[], x: number, y: number, w: number, dark = false) => {
    items.forEach((item, i) => T(s, item, { x, y: y + i * 0.85, w, h: 0.75, fontSize: 17, color: dark ? C.cream : C.wineInk, fit: "shrink" }));
  };
  {
    const s = add(); s.background = { color: C.cream };
    discussionHeading(s, "A transparent price framework", "Developer discussion · static estimates at the supplied default rate");
    T(s, `${TOTAL_UNITS} total units`, { x: 0.7, y: 2.7, w: 5.5, h: 0.6, fontSize: 28, color: C.burgundy });
    Object.entries(UNIT_CONFIG).forEach(([type, config], i) => {
      const y = 3.5 + i * 1.05;
      T(s, type, { x: 0.7, y, w: 5.5, h: 0.4, fontSize: 22, color: C.burgundy });
      T(s, `${config.areasSqFt.join(" · ")} sq ft / Development: ₹${config.developmentChargeLakhs} lakh`, { x: 0.7, y: y + 0.5, w: 5.5, h: 0.6, fontSize: 14, color: C.wineInk });
      const quote = calculateUnitQuote(config.areasSqFt[0], DEFAULT_RATE_PER_SQFT, config.developmentChargeLakhs);
      T(s, `${type} · ${config.areasSqFt[0]} sq ft
₹${(quote.totalRupees / 100000).toFixed(2)} lakh`, { x: 7.0, y, w: 5.5, h: 0.95, fontSize: 24, color: C.burgundy });
    });
    T(s, "Usable area × ₹10,000 per sq ft + development charges", { x: 0.7, y: 6.45, w: 12, h: 0.3, fontSize: 12, color: C.wineInk });
  }
  {
    const s = add(); s.background = { color: C.cream };
    discussionHeading(s, "Same road, six choices", "Central Maxima and five competitors · pricing, possession and each side’s strengths");
    const hdr = { bold: true, color: C.cream, fill: { color: C.burgundy }, fontSize: 11 };
    s.addTable([
      ["Competitor", "Published price", "Possession", "Their edge"].map((t) => ({ text: t, options: hdr })),
      ...COMPETITORS.map((c) => [
        { text: c.name, options: { bold: true, color: C.burgundy, fontSize: 11 } },
        { text: c.price, options: { fontSize: 10, color: C.wineInk } },
        { text: c.possession, options: { fontSize: 10, color: C.wineInk } },
        { text: c.edge, options: { fontSize: 10, color: C.wineInk } },
      ]),
    ], { x: 0.7, y: 2.6, w: 6.6, colW: [1.9, 1.7, 1.1, 1.9], rowH: 0.48, border: { type: "solid", color: C.gold, pt: 0.5 }, fontFace: "Aptos" });
    T(s, "Rival quotes are public, mostly carpet area, excluding charges — not like-for-like.", { x: 0.7, y: 6.05, w: 6.6, h: 0.3, fontSize: 9, color: C.wineInk });
    s.addShape("rect", { x: 7.6, y: 2.6, w: 5.1, h: 1.75, fill: { color: C.ink } });
    T(s, "OUR EDGE — SELL THIS FIRST", { x: 7.8, y: 2.65, w: 4.8, h: 0.35, fontSize: 11, color: C.gold, bold: true, charSpacing: 2 });
    T(s, OUR_EDGE.map((e) => "✦ " + e).join("\n"), { x: 7.8, y: 3.0, w: 4.8, h: 1.3, fontSize: 11, color: C.cream, valign: "top" });
    T(s, "THEIR EDGE — ACCEPT, DON'T DENY", { x: 7.6, y: 4.45, w: 5.1, h: 0.3, fontSize: 11, color: C.burgundy, bold: true, charSpacing: 2 });
    T(s, THEIR_EDGE.map((e) => "— " + e).join("\n"), { x: 7.6, y: 4.75, w: 5.1, h: 0.75, fontSize: 10, color: C.wineInk, valign: "top" });
  }
  {
    const s = add(); s.background = { color: C.cream };
    discussionHeading(s, "A measured release, with room to grow", "Jan 2027 to Jan 2028 · ₹500 per sq ft increase at each 35-unit step");
    SALES_BATCHES.forEach((batch, i) => {
      const x = 0.7 + i * 2.55;
      T(s, batch.period, { x, y: 2.5, w: 2.3, h: 0.4, fontSize: 14, color: C.burgundy, bold: true });
      T(s, batch.label, { x, y: 3.0, w: 2.3, h: 0.6, fontSize: 19, color: C.wineInk });
      T(s, `₹${batch.rate.toLocaleString("en-IN")}`, { x, y: 3.9, w: 2.3, h: 0.7, fontSize: 26, color: C.burgundy });
      T(s, "per sq ft", { x, y: 4.7, w: 2.3, h: 0.4, fontSize: 14, color: C.wineInk });
    });
  }
  {
    const s = add(); s.background = { color: C.cream };
    T(s, "SALES EXECUTION", { x: 0.7, y: 0.45, w: 8, h: 0.3, fontSize: 12, bold: true, color: C.burgundy });
    T(s, "How we will build 35 bookings", { x: 0.7, y: 0.95, w: 8.8, h: 0.65, fontSize: 32, bold: true, color: C.burgundy, margin: 0 });
    T(s, "Channel-led reach, always-on digital and a disciplined conversion engine.", { x: 0.7, y: 1.72, w: 8.5, h: 0.4, fontSize: 15, color: C.wineInk, margin: 0 });
    T(s, String(BOOKING_ENGINE.monthlyTarget), { x: 10, y: 0.65, w: 1.4, h: 0.9, fontSize: 60, color: C.burgundy, margin: 0 });
    T(s, "Bookings / month\nProposed target", { x: 11.4, y: 0.85, w: 1.3, h: 0.65, fontSize: 12, color: C.wineInk, margin: 0 });
    BOOKING_ENGINE.pillars.forEach((pillar, i) => {
      const x = 0.7 + i * 4.1;
      s.addShape("rect", { x, y: 2.3, w: 3.7, h: 0.04, fill: { color: C.gold }, line: { color: C.gold } });
      T(s, `0${i + 1} · ${pillar.title}`, { x, y: 2.5, w: 3.7, h: 0.4, fontSize: 14, bold: true, color: C.burgundy, margin: 0 });
      T(s, pillar.metric, { x, y: 3.0, w: 3.7, h: 0.6, fontSize: i === 2 ? 28 : 40, color: C.burgundy, margin: 0 });
      T(s, pillar.label, { x, y: 3.65, w: 3.7, h: 0.3, fontSize: 12, color: C.wineInk, margin: 0 });
      pillar.points.forEach((point, j) => T(s, point, { x, y: 4.12 + j * 0.58, w: 3.7, h: 0.5, fontSize: 16, color: C.wineInk, margin: 0, valign: "top" }));
      T(s, pillar.kpi, { x, y: 5.94, w: 3.7, h: 0.45, fontSize: 12, color: C.burgundy, margin: 0 });
    });
    T(s, BOOKING_ENGINE.loop.join(" → "), { x: 0.7, y: 6.5, w: 4.7, h: 0.3, fontSize: 16, color: C.burgundy, bold: true, margin: 0 });
    T(s, BOOKING_ENGINE.review, { x: 5.55, y: 6.45, w: 7.1, h: 0.45, fontSize: 11, color: C.wineInk, margin: 0 });
    T(s, BOOKING_ENGINE.qualification, { x: 1.45, y: 7.0, w: 9.6, h: 0.28, fontSize: 9, color: C.wineInk, margin: 0 });
  }
  {
    const s = add(); s.background = { color: C.ink };
    const image = imgs[IMG.channelPartners]; if (image) s.addImage({ data: image, x: 0, y: 0, w: 5.7, h: H });
    T(s, "Build reach, align the spend", { x: 6.2, y: 0.7, w: 6.5, h: 1.2, fontSize: 33, color: C.cream });
    MARKETING_CHANNELS.forEach((item, i) => T(s, item, { x: 6.2, y: 2.3 + i * 0.64, w: 6.4, h: 0.55, fontSize: 17, color: C.cream }));
    T(s, "Marketing spend: actuals / approved budget\nChannel partner brokerage: developer’s plan; amount to confirm\nOffline arrangements: to be discussed", { x: 6.2, y: 5.75, w: 6.4, h: 1.0, fontSize: 13, color: C.goldBright });
  }
  {
    const s = add(); s.background = { color: C.cream };
    discussionHeading(s, "Scale the team with the sales milestone", "Proposed staffing for the initial release and the next phase");
    [{ title: "First 35 units", team: INITIAL_TEAM_ROLES }, { title: "From unit 36", team: TEAM_ROLES_AFTER_36 }].forEach((group, i) => {
      const x = 0.7 + i * 6.3;
      T(s, group.title, { x, y: 2.7, w: 5.8, h: 0.6, fontSize: 22, color: C.burgundy });
      s.addTable([[{ text: "Role" }, { text: "People" }], ...group.team.map((row) => [{ text: row.role }, { text: String(row.count) }])], { x, y: 3.3, w: 5.8, border: { color: C.gold, pt: 0.5 }, color: C.wineInk, fontFace: "Aptos", fontSize: 15, rowH: 0.4, margin: 0.1 });
    });
    s.addTable(COMMON_TEAM_ROLES.map((row) => [{ text: row.role }, { text: String(row.count), options: { colspan: 2, align: "center" as const } }]), { x: 0.7, y: 5.65, w: 11.9, colW: [5.95, 2.975, 2.975], border: { color: C.gold, pt: 0.5 }, color: C.wineInk, fontFace: "Aptos", fontSize: 15, rowH: 0.33, margin: 0.07 });
  }
  {
    const s = add(); s.background = { color: C.cream };
    const image = imgs[IMG.salesOffice]; if (image) s.addImage({ data: image, x: 8.5, y: 0, w: 4.83, h: H });
    T(s, "THE MAXIMA EXPERIENCE CENTRE", { x: 0.7, y: 0.45, w: 7.3, h: 0.35, fontSize: 13, color: C.burgundy, bold: true });
    T(s, "Set the team up to execute", { x: 0.7, y: 0.8, w: 7.3, h: 1.2, fontSize: 34, color: C.burgundy });
    rows(s, SITE_SUPPORT_ITEMS, 0.7, 2.5, 7.1);
  }
  {
    const s = add(); s.background = { color: C.ink };
    bg(s, imgs[IMG.handshake]); overlay(s, C.ink, 15);
    T(s, "Clear roles. Shared alignment.", { x: 0.7, y: 0.8, w: 12, h: 0.8, fontSize: 36, color: C.cream });
    T(s, "Proposed discussion points only — confirm scope and ownership together.", { x: 0.7, y: 1.8, w: 12, h: 0.6, fontSize: 15, color: C.goldBright });
    T(s, "SKYLINE · PROPOSED", { x: 0.7, y: 2.8, w: 5.8, h: 0.4, fontSize: 14, color: C.goldBright });
    T(s, "DEVELOPER · TO ALIGN", { x: 7, y: 2.8, w: 5.6, h: 0.4, fontSize: 14, color: C.goldBright });
    rows(s, SKYLINE_PROPOSED_ROLES, 0.7, 3.5, 5.8, true); rows(s, DEVELOPER_ALIGNMENT_ITEMS, 7, 3.5, 5.6, true);
  }

  /* 10 · Gallery */
  {
    const s = add();
    s.background = { color: C.ink };
    T(s, "LIFE, ELEVATED", { x: 0.7, y: 0.5, w: 12, h: 0.6, fontSize: 28, color: C.cream, bold: true });
    const grid = [
      [IMG.interiorIso3, 0.6, 1.3, 6.2, 5.6],
      [IMG.towerGoldPortrait, 7.1, 1.3, 3.0, 5.6],
      [IMG.aerial, 10.4, 1.3, 2.4, 2.7],
      [IMG.heroSunset, 10.4, 4.2, 2.4, 2.7],
    ] as const;
    for (const [img, x, y, w, h] of grid) {
      { const image = imgs[img]; if (image) s.addImage({ data: image, x, y, w, h, sizing: { type: "cover", w, h } }); }
    }
  }

  /* 11 · Closing */
  {
    const s = add();
    s.background = { color: C.cream };
    { const image = imgs[IMG.closingTower]; if (image) s.addImage({ data: image, x: 7.75, y: 0.22, w: 4.9, h: 6.25, sizing: { type: "contain", w: 4.9, h: 6.25 } }); }
    T(s, "MAKE YOUR NEXT MOVE", { x: 0.75, y: 1.25, w: 5.9, h: 0.4, fontSize: 12, color: C.burgundy, charSpacing: 4, bold: true });
    T(s, "Make your next move", { x: 0.7, y: 1.8, w: 6.4, h: 0.8, fontSize: 34, color: C.burgundy, bold: true, fit: "shrink" });
    T(s, "Central", { x: 0.7, y: 2.55, w: 5.7, h: 0.75, fontSize: 34, color: C.gold, italic: true });
    T(s, "Experience excellence at a well-connected address in Shilphata.", { x: 0.75, y: 3.6, w: 5.8, h: 0.75, fontSize: 16, color: C.wineInk, fit: "shrink" });
    T(s, "Shilphata", { x: 0.75, y: 4.65, w: 5.8, h: 0.4, fontSize: 15, color: C.wineInk });
    T(s, "RERA Certificate Approved", { x: 0.75, y: 5.2, w: 5.8, h: 0.4, fontSize: 10, color: C.burgundy });
    s.addShape("rect", { x: 0, y: 6.2, w: W, h: 1.3, fill: { color: C.ink }, line: { color: C.ink } });
    T(s, DISCLAIMER, { x: 1.75, y: 6.5, w: 8.4, h: 0.7, fontSize: 9, color: C.cream, transparency: 25, fit: "shrink" });
    { const image = imgs[IMG.centralMaximaLogo]; if (image) s.addImage({ data: image, x: 0.75, y: 6.32, w: 0.79, h: 1.17, sizing: { type: "contain", w: 0.79, h: 1.17 } }); }
    { const image = imgs[IMG.skylineLogo]; if (image) s.addImage({ data: image, x: 10.55, y: 6.48, w: 2.1, h: 0.7, sizing: { type: "contain", w: 2.1, h: 0.7 } }); }
  }

  // Add footer marks after backgrounds/content so they remain visible.
  slides.forEach((slide, index) => {
    if (index < 2 || index === slides.length - 1) return;
    const projectLogo = imgs[IMG.centralMaximaLogo];
    const partnerLogo = imgs[IMG.skylineLogo];
    slide.addShape("roundRect", { x: 0.7, y: 6.82, w: 0.5, h: 0.6, fill: { color: C.ink, transparency: 45 }, line: { color: C.ink, transparency: 100 }, rectRadius: 0.04 });
    if (projectLogo) slide.addImage({ data: projectLogo, x: 0.78, y: 6.89, w: 0.34, h: 0.5 });
    slide.addShape("roundRect", { x: 11.25, y: 6.93, w: 1.45, h: 0.45, fill: { color: C.ink, transparency: 45 }, line: { color: C.ink, transparency: 100 }, rectRadius: 0.04 });
    if (partnerLogo) slide.addImage({ data: partnerLogo, x: 11.35, y: 6.99, w: 1.25, h: 0.33 });
  });

  const blob = (await pptx.write({ outputType: "blob" })) as Blob;

  /* Inject a slow fade transition on every slide. */
  const zip = await JSZip.loadAsync(blob);
  const contentTypes = zip.file("[Content_Types].xml");
  if (contentTypes) {
    const xml = await contentTypes.async("string");
    zip.file("[Content_Types].xml", xml.replace(/<Override\b[^>]*PartName="([^"]+)"[^>]*\/>/g, (entry: string, part: string) => zip.file(part.replace(/^\//, "")) ? entry : ""));
  }
  const presentation = zip.file("ppt/presentation.xml");
  if (presentation) {
    const doc = new DOMParser().parseFromString(await presentation.async("string"), "application/xml");
    const order = ["sldMasterIdLst", "notesMasterIdLst", "handoutMasterIdLst", "sldIdLst", "sldSz", "notesSz", "smartTags", "embeddedFontLst", "custShowLst", "photoAlbum", "custDataLst", "kinsoku", "defaultTextStyle", "extLst"];
    const children = Array.from(doc.documentElement.children);
    children.sort((a, b) => order.indexOf(a.localName) - order.indexOf(b.localName));
    children.forEach((child) => doc.documentElement.appendChild(child));
    zip.file("ppt/presentation.xml", new XMLSerializer().serializeToString(doc));
  }
  for (const name of Object.keys(zip.files)) {
    if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) {
      const file = zip.file(name);
      if (!file) continue;
      let xml = await file.async("string");
      const slideDoc = new DOMParser().parseFromString(xml, "application/xml");
      Array.from(slideDoc.getElementsByTagNameNS("http://schemas.openxmlformats.org/presentationml/2006/main", "cNvPr")).forEach((shape, index) => shape.setAttribute("id", String(index + 1)));
      xml = new XMLSerializer().serializeToString(slideDoc);
      if (!xml.includes("<p:transition")) {
        const transition = '<p:transition spd="med" advClick="1"><p:fade thruBlk="1"/></p:transition>';
        xml = xml.includes("<p:clrMapOvr")
          ? xml.replace("<p:clrMapOvr", `${transition}<p:clrMapOvr`)
          : xml.replace("</p:sld>", `${transition}</p:sld>`);
        zip.file(name, xml);
      }
    }
  }
  return zip.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
}
