import type { Tables } from "@/integrations/supabase/types";

export type Partner = Tables<"crm_channel_partners">;
export type Booking = Tables<"crm_bookings">;
export type Offer = Omit<Tables<"crm_cp_offers">, "slabs"> & { slabs: OfferSlab[] };
export type OfferSlab = { min_bookings: number; pct: number };

/** One client row read from a partner's file or typed list. */
export type UploadRow = { name: string; phone: string; requirement?: string; budget?: string; location?: string; notes?: string };
export type CheckResult = "new" | "duplicate" | "already_yours" | "invalid";

export const CHECK_LABELS: Record<CheckResult | "added", string> = {
  new: "New", added: "Added", duplicate: "Already with us", already_yours: "Already given by you", invalid: "Not a valid mobile",
};

export const TAG_DAYS = 45;
export const RELEASE_SHARE = 0.3;

// Reading lists ---------------------------------------------------------------

/** Last 10 digits of an Indian mobile number, or "" when it is not one. */
export function cleanMobile(value: unknown) {
  const digits = String(value ?? "").replace(/\D/g, "");
  const last = digits.length > 10 && /^(91|0)/.test(digits) ? digits.slice(-10) : digits;
  return /^[6-9]\d{9}$/.test(last) ? last : "";
}

const PHONE_IN_TEXT = /(?:\+?91[\s-]?|0)?[6-9](?:[\s-]?\d){9}(?!\d)/g;

function tidyName(value: string) {
  return value
    .replace(/^[\s\d.)\]:,-]+/, "")
    .replace(/[\s|,;:-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b([a-z])([a-z]*)/gi, (_, first: string, rest: string) => first.toUpperCase() + rest.toLowerCase())
    .slice(0, 100);
}

/**
 * Finds name + mobile pairs in free text: pasted WhatsApp lists, CSV lines or
 * text taken from a PDF. Each mobile takes the words on its own line as the
 * name; numbers on one line each get the text before them.
 */
export function rowsFromText(text: string): UploadRow[] {
  const rows: UploadRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const matches = [...line.matchAll(PHONE_IN_TEXT)];
    let cursor = 0;
    for (const match of matches) {
      const phone = cleanMobile(match[0]);
      const start = match.index ?? 0;
      const before = line.slice(cursor, start);
      cursor = start + match[0].length;
      if (!phone) continue;
      const after = matches.length === 1 ? line.slice(cursor) : "";
      const name = tidyName(/[a-z]/i.test(before) ? before : after.replace(/^[\s,;|:-]+/, "").split(/[,;|\t]/)[0] ?? "");
      rows.push({ name, phone });
    }
  }
  return dedupeRows(rows);
}

const HEADER_HINTS: Record<keyof UploadRow, RegExp> = {
  name: /^(client|customer|lead)?\s*name|^naam/i,
  phone: /mobile|phone|contact|number|cell|whats\s*app|^no\.?$/i,
  requirement: /config|requirement|bhk|type/i,
  budget: /budget/i,
  location: /location|area|city|address/i,
  notes: /remark|note|comment/i,
};

/** Reads rows from a sheet (first row may be headings; columns are guessed). */
export function rowsFromTable(table: unknown[][]): UploadRow[] {
  const cells = table.map(row => row.map(cell => String(cell ?? "").trim()));
  const nonEmpty = cells.filter(row => row.some(Boolean));
  if (!nonEmpty.length) return [];
  const first = nonEmpty[0]!;
  const hasHeader = first.some(cell => HEADER_HINTS.phone.test(cell) || HEADER_HINTS.name.test(cell)) && !first.some(cell => cleanMobile(cell));
  const body = hasHeader ? nonEmpty.slice(1) : nonEmpty;
  const columns: Partial<Record<keyof UploadRow, number>> = {};
  if (hasHeader) {
    for (const key of Object.keys(HEADER_HINTS) as (keyof UploadRow)[]) {
      const index = first.findIndex((cell, at) => HEADER_HINTS[key].test(cell) && !Object.values(columns).includes(at));
      if (index >= 0) columns[key] = index;
    }
  }
  if (columns.phone === undefined) {
    // The column where most cells are mobiles.
    const width = Math.max(...body.map(row => row.length));
    let best = -1, bestCount = 0;
    for (let at = 0; at < width; at++) {
      const count = body.filter(row => cleanMobile(row[at])).length;
      if (count > bestCount) { best = at; bestCount = count; }
    }
    if (best < 0) return rowsFromText(cells.map(row => row.join(" ")).join("\n"));
    columns.phone = best;
  }
  if (columns.name === undefined) {
    const width = Math.max(...body.map(row => row.length));
    let best = -1, bestCount = 0;
    for (let at = 0; at < width; at++) {
      if (at === columns.phone) continue;
      const count = body.filter(row => /[a-z]{2}/i.test(row[at] ?? "") && !cleanMobile(row[at])).length;
      if (count > bestCount) { best = at; bestCount = count; }
    }
    if (best >= 0) columns.name = best;
  }
  const pick = (row: string[], key: keyof UploadRow) => (columns[key] === undefined ? "" : row[columns[key]!] ?? "");
  const rows: UploadRow[] = [];
  for (const row of body) {
    const phone = cleanMobile(pick(row, "phone"));
    if (!phone) {
      // A second number in another cell of the row still counts.
      const other = row.map(cleanMobile).find(Boolean);
      if (!other) continue;
      rows.push({ name: tidyName(pick(row, "name")), phone: other });
      continue;
    }
    const extra = (key: keyof UploadRow) => pick(row, key).slice(0, key === "notes" ? 300 : 80) || undefined;
    rows.push(Object.fromEntries(Object.entries({
      name: tidyName(pick(row, "name")), phone,
      requirement: extra("requirement"), budget: extra("budget"), location: extra("location"), notes: extra("notes"),
    }).filter(([, value]) => value !== undefined)) as UploadRow);
  }
  return dedupeRows(rows);
}

/** One row per mobile; the first name found wins. */
export function dedupeRows(rows: UploadRow[]) {
  const seen = new Map<string, UploadRow>();
  for (const row of rows) {
    const existing = seen.get(row.phone);
    if (!existing) seen.set(row.phone, row);
    else if (!existing.name && row.name) seen.set(row.phone, { ...existing, name: row.name });
  }
  return [...seen.values()];
}

// Brokerage ----------------------------------------------------------------------

export function parseSlabs(value: unknown): OfferSlab[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => ({ min_bookings: Number((item as OfferSlab)?.min_bookings), pct: Number((item as OfferSlab)?.pct) }))
    .filter(slab => Number.isFinite(slab.min_bookings) && slab.min_bookings >= 1 && Number.isFinite(slab.pct) && slab.pct >= 0)
    .sort((a, b) => a.min_bookings - b.min_bookings);
}

type BookingLike = { id: string; cp_id: string | null; booked_on: string; agreement_value: number; payment_received: number; brokerage_pct_override: number | null; brokerage_status: string };
type OfferLike = { name: string; starts_on: string; ends_on: string; cp_ids: string[]; slabs: OfferSlab[]; active: boolean };

export type BrokerageLine = {
  pct: number;
  amount: number;
  basis: string;
  paidShare: number;
  /** Released: paid out. Ready: 30% received, can be released. Waiting: under 30%. */
  state: "released" | "ready" | "waiting";
};

/**
 * Brokerage for one booking. Order: a % fixed on the booking itself, then the
 * partner's own % (else the default %), raised by the best slab of any offer
 * running on the booking date. A slab counts all of that partner's bookings
 * inside the offer dates and applies to every one of them.
 */
export function brokerageFor(booking: BookingLike, all: BookingLike[], offers: OfferLike[], partnerPct: number | null, defaultPct: number): BrokerageLine {
  let pct = defaultPct;
  let basis = "Default rate";
  if (partnerPct !== null && partnerPct !== undefined) { pct = Number(partnerPct); basis = "Partner rate"; }
  if (booking.cp_id) {
    for (const offer of offers) {
      if (!offer.active || booking.booked_on < offer.starts_on || booking.booked_on > offer.ends_on) continue;
      if (offer.cp_ids.length && !offer.cp_ids.includes(booking.cp_id)) continue;
      const count = all.filter(other => other.cp_id === booking.cp_id && other.booked_on >= offer.starts_on && other.booked_on <= offer.ends_on).length;
      const slab = [...offer.slabs].reverse().find(item => count >= item.min_bookings);
      // An offer only ever improves the rate.
      if (slab && slab.pct > pct) { pct = slab.pct; basis = `${offer.name} (${count} booking${count === 1 ? "" : "s"})`; }
    }
  }
  if (booking.brokerage_pct_override !== null && booking.brokerage_pct_override !== undefined) { pct = Number(booking.brokerage_pct_override); basis = "Set on this booking"; }
  const value = Number(booking.agreement_value);
  const paidShare = value > 0 ? Number(booking.payment_received) / value : 0;
  return {
    pct,
    amount: Math.round((value * pct) / 100),
    basis,
    paidShare,
    state: booking.brokerage_status === "released" ? "released" : paidShare >= RELEASE_SHARE ? "ready" : "waiting",
  };
}

export const BROKERAGE_STATE_LABELS: Record<BrokerageLine["state"], string> = {
  released: "Released", ready: "Ready to release", waiting: "Waiting for 30% payment",
};

export function formatRupees(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return `₹${Math.round(Number(value)).toLocaleString("en-IN")}`;
}

export function formatLakh(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  if (!Number(value)) return "₹0";
  const lakh = Number(value) / 100000;
  return lakh >= 100 ? `₹${(lakh / 100).toFixed(2)} Cr` : `₹${lakh.toFixed(lakh >= 10 ? 1 : 2)} L`;
}

/** Days left on a partner's tag (rounded up), or null when not running. */
export function tagDaysLeft(until: string | null | undefined, now = Date.now()) {
  if (!until) return null;
  if (until === "infinity") return Infinity;
  const left = new Date(until).getTime() - now;
  return left > 0 ? Math.ceil(left / 86_400_000) : null;
}

export const TAG_STATE_LABELS: Record<string, string> = {
  active: "Tagged to you", permanent: "Booked · yours", with_us: "Already with us", expired: "Tag ended",
};
