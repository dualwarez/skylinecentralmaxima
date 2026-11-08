// Builds the PPTX download from the same content as the web deck,
// then injects a slow fade transition on every slide.
import JSZip from "jszip";
import {
  AMENITIES,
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
  ];
  const imgs: Record<string, string | undefined> = {};
  await Promise.all(urls.map(async (u) => { imgs[u] = await toDataUrl(u); }));

  const add = () => pptx.addSlide();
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

  /* 01 · Cover */
  {
    const s = add();
    bg(s, imgs[IMG.cinematicDuskHero]);
    overlay(s, C.ink, 45);
    if (imgs[IMG.skylineLogo]) s.addImage({ data: imgs[IMG.skylineLogo]!, x: 4.75, y: 0.35, w: 3.83, h: 1.28, sizing: { type: "contain", w: 3.83, h: 1.28 } });
    T(s, "PRESENTS", { x: 4.8, y: 1.68, w: 3.73, h: 0.35, fontSize: 13, color: C.goldBright, charSpacing: 4, bold: true, align: "center" });
    T(s, "SHIL–MUMBRA · RESIDENTIAL & RETAIL", { x: 2.2, y: 2.45, w: 8.95, h: 0.4, fontSize: 13, color: C.goldBright, charSpacing: 4, bold: true, align: "center" });
    T(s, "CENTRAL MAXIMA", { x: 1.0, y: 2.9, w: 11.33, h: 1.2, fontSize: 58, color: C.cream, bold: true, align: "center" });
    T(s, "Live the Upgrade.", { x: 2.7, y: 4.15, w: 7.93, h: 0.7, fontSize: 30, italic: true, color: C.goldBright, align: "center" });
    T(s, "RERA CERTIFICATE APPROVED", { x: 4.2, y: 5.25, w: 4.93, h: 0.5, shape: "roundRect", fill: { color: C.deep, transparency: 20 }, fontSize: 12, color: C.cream, align: "center", charSpacing: 3 });
    T(s, "Shilphata, Navi Mumbai · Grade A Destination", { x: 2.2, y: 6.7, w: 8.95, h: 0.4, fontSize: 13, color: C.cream, transparency: 20, align: "center" });
  }

  /* 02 · Vision */
  {
    const s = add();
    s.background = { color: C.cream };
    T(s, "THE STRUCTURE", { x: 0.7, y: 1.1, w: 5, h: 0.4, fontSize: 12, color: C.burgundy, charSpacing: 4, bold: true });
    T(s, "One address. Multiple possibilities.", { x: 0.65, y: 1.5, w: 6.5, h: 1.5, fontSize: 40, color: C.burgundy, bold: true });
    T(s, "A landmark of excellence, thoughtfully crafted for discerning professionals and forward-thinking families — a Grade A destination in the emerging hub of Shil–Mumbra that empowers every ambition.", { x: 0.7, y: 3.1, w: 6.2, h: 1.8, fontSize: 16, color: C.wineInk });
    const stats: [string, string][] = [["2", "Magnificent Towers"], ["1 & 2", "BHK Homes"], ["Retail", "Commercial Spaces"], ["Jodi", "Flat Options"]];
    stats.forEach(([v, l], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      T(s, v, { x: 0.7 + col * 3.2, y: 5.0 + row * 1.0, w: 1.4, h: 0.9, fontSize: 30, color: C.burgundy, bold: true, valign: "middle" });
      T(s, l.toUpperCase(), { x: 2.0 + col * 3.2, y: 5.0 + row * 1.0, w: 1.9, h: 0.9, fontSize: 10, color: C.wineInk, valign: "middle", charSpacing: 2 });
    });
    if (imgs[IMG.towerDay]) s.addImage({ data: imgs[IMG.towerDay]!, x: 7.4, y: 0.5, w: 5.4, h: 6.5, sizing: { type: "cover", w: 5.4, h: 6.5 } });
  }

  /* 03 · Connectivity */
  {
    const s = add();
    s.background = { color: C.ink };
    if (imgs[IMG.duskCity]) s.addImage({ data: imgs[IMG.duskCity]!, x: 0, y: 0, w: W, h: H, sizing: { type: "cover", w: W, h: H } });
    overlay(s, C.ink, 15);
    T(s, "REGIONAL GROWTH CORRIDOR", { x: 0.7, y: 1.0, w: 6, h: 0.4, fontSize: 12, color: C.gold, charSpacing: 4, bold: true });
    T(s, "At the Shil–Thane crossroads", { x: 0.65, y: 1.4, w: 7, h: 1.0, fontSize: 38, color: C.cream, bold: true });
    TRAVEL_TIMES.forEach((t, i) => {
      const y = 2.7 + i * 0.85;
      T(s, t.place, { x: 0.7, y, w: 4.6, h: 0.7, fontSize: 19, color: C.cream, valign: "middle" });
      T(s, `${t.minutes} min`, { x: 5.3, y, w: 1.8, h: 0.7, fontSize: 26, color: C.goldBright, bold: true, align: "right", valign: "middle" });
    });
    T(s, "Strategically positioned near the upcoming MMRDA Metro Line 12 corridor and the Kalyan Growth Centre — promising enhanced connectivity across the region.", { x: 0.7, y: 6.2, w: 6.4, h: 1.1, fontSize: 13, color: C.cream, transparency: 20 });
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
      if (imgs[c.img]) s.addImage({ data: imgs[c.img]!, x, y: 2.1, w: 5.8, h: 2.4, sizing: { type: "cover", w: 5.8, h: 2.4 } });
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
      if (imgs[img]) s.addImage({ data: imgs[img]!, x, y: 2.2, w: 5.8, h: 3.9, sizing: { type: "contain", w: 5.8, h: 3.9 } });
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
      if (imgs[img]) s.addImage({ data: imgs[img]!, x, y: 1.6, w: 3.9, h: 3.6, sizing: { type: "cover", w: 3.9, h: 3.6 } });
      T(s, label, { x, y: 5.3, w: 3.9, h: 0.6, fontSize: 20, color: C.goldBright, bold: true, align: "center" });
    });
    T(s, "A BETTER RHYTHM TO EVERYDAY LIFE", { x: 0.7, y: 0.6, w: 12, h: 0.5, fontSize: 22, color: C.cream, bold: true, align: "center", charSpacing: 2 });
    T(s, AMENITIES.join("  ·  "), { x: 0.7, y: 6.3, w: 12, h: 0.5, fontSize: 12, color: C.cream, align: "center", charSpacing: 2 });
  }

  /* 08 · Retail */
  {
    const s = add();
    s.background = { color: C.deep };
    if (imgs[IMG.retail]) s.addImage({ data: imgs[IMG.retail]!, x: 0, y: 0, w: 7.3, h: H, sizing: { type: "cover", w: 7.3, h: H } });
    T(s, "COMMERCIAL", { x: 7.8, y: 1.1, w: 5, h: 0.4, fontSize: 12, color: C.gold, charSpacing: 4, bold: true });
    T(s, "A place for business to be seen", { x: 7.75, y: 1.5, w: 5.3, h: 1.3, fontSize: 30, color: C.cream, bold: true });
    T(s, RETAIL_POINTS.map((p) => ({ text: p, options: { bullet: { characterCode: "2022" }, breakLine: true, color: C.cream } })) as never, { x: 7.8, y: 3.0, w: 5.2, h: 2.8, fontSize: 13, paraSpaceAfter: 8 });
    T(s, "Maximum Growth. Invest in the future.", { x: 7.8, y: 6.2, w: 5.2, h: 0.7, fontSize: 18, italic: true, color: C.goldBright });
  }

  /* 09 · Growth */
  {
    const s = add();
    s.background = { color: C.ink };
    if (imgs[IMG.goldTexture]) s.addImage({ data: imgs[IMG.goldTexture]!, x: 0, y: 0, w: W, h: H, sizing: { type: "cover", w: W, h: H }, transparency: 55 });
    T(s, "GRADE A DESTINATION · SHIL–MUMBRA", { x: 0.7, y: 2.2, w: 12, h: 0.5, fontSize: 13, color: C.gold, align: "center", charSpacing: 4, bold: true });
    T(s, "Maximum Growth.", { x: 0.7, y: 2.8, w: 12, h: 1.3, fontSize: 54, color: C.goldBright, bold: true, align: "center" });
    T(s, "Invest in the future.", { x: 0.7, y: 4.1, w: 12, h: 0.9, fontSize: 34, italic: true, color: C.cream, align: "center" });
    T(s, "RERA CERTIFICATE APPROVED", { x: 4.4, y: 5.2, w: 4.5, h: 0.6, shape: "roundRect", fill: { color: C.deep, transparency: 15 }, line: { color: C.gold }, fontSize: 13, color: C.goldBright, align: "center", valign: "middle", charSpacing: 3 });
    T(s, "Retail spaces at a high-traffic intersection — highly lucrative for investment, with reduced external noise and enhanced safety and security.", { x: 2.2, y: 6.1, w: 9, h: 1.0, fontSize: 13, color: C.cream, transparency: 25, align: "center" });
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
      if (imgs[img]) s.addImage({ data: imgs[img]!, x, y, w, h, sizing: { type: "cover", w, h } });
    }
  }

  /* 11 · Closing */
  {
    const s = add();
    s.background = { color: C.cream };
    if (imgs[IMG.closingTower]) s.addImage({ data: imgs[IMG.closingTower]!, x: 7.75, y: 0.22, w: 4.9, h: 6.25, sizing: { type: "contain", w: 4.9, h: 6.25 } });
    T(s, "MAKE YOUR NEXT MOVE", { x: 0.75, y: 1.25, w: 5.9, h: 0.4, fontSize: 12, color: C.burgundy, charSpacing: 4, bold: true });
    T(s, "Make your next move", { x: 0.7, y: 1.8, w: 6.4, h: 0.8, fontSize: 34, color: C.burgundy, bold: true, fit: "shrink" });
    T(s, "Central", { x: 0.7, y: 2.55, w: 5.7, h: 0.75, fontSize: 34, color: C.gold, italic: true });
    T(s, "Experience excellence at a well-connected address in Shilphata.", { x: 0.75, y: 3.6, w: 5.8, h: 0.75, fontSize: 16, color: C.wineInk, fit: "shrink" });
    T(s, "Shilphata, Navi Mumbai", { x: 0.75, y: 4.65, w: 5.8, h: 0.4, fontSize: 15, color: C.wineInk });
    T(s, "RERA Certificate Approved", { x: 0.75, y: 5.2, w: 5.8, h: 0.4, fontSize: 13, color: C.burgundy });
    T(s, DISCLAIMER, { x: 0.75, y: 6.55, w: 8.75, h: 0.55, fontSize: 9, color: C.wineInk, transparency: 25, fit: "shrink" });
    T(s, "11 / 11", { x: 0.75, y: 7.18, w: 1.0, h: 0.2, fontSize: 8, color: C.burgundy });
    if (imgs[IMG.skylineLogo]) s.addImage({ data: imgs[IMG.skylineLogo]!, x: 10.55, y: 6.48, w: 2.1, h: 0.7, sizing: { type: "contain", w: 2.1, h: 0.7 } });
  }

  const blob = (await pptx.write({ outputType: "blob" })) as Blob;

  /* Inject a slow fade transition on every slide. */
  const zip = await JSZip.loadAsync(blob);
  for (const name of Object.keys(zip.files)) {
    if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) {
      const file = zip.file(name)!;
      let xml = await file.async("string");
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
