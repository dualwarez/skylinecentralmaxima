import type { Tables } from "@/integrations/supabase/types";

export type Partner = Tables<"crm_channel_partners">;
export type Booking = Tables<"crm_bookings">;
export type Offer = Omit<Tables<"crm_cp_offers">, "slabs"> & { slabs: OfferSlab[] };
export type OfferSlab = { min_bookings: number; pct: number };

/** One client row read from a partner's file or typed list. */
export type UploadRow = { name: string; phone: string; requirement?: string; budget?: string; location?: string; notes?: string; /** Extra times the same mobile was in the list. */ repeats?: number };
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

// Never starts or ends inside a longer number, so a mistyped 12-digit number is
// not cut down to somebody else's mobile.
const PHONE_IN_TEXT = /(?<![\dA-Za-z])(?:\+?91[\s.-]?|0[\s.-]?)?[6-9](?:[\s.-]?\d){9}(?![\s.-]?\d)/g;
/** A run of digits that was probably meant to be a mobile: 8 to 14 digits. */
const NUMBER_LIKE = /(?<![\dA-Za-z,/])\+?\d(?:[\s.-]?\d){7,13}(?![\d,/])/g;
const DATE_LIKE = /\b\d{1,2}[-./]\d{1,2}[-./]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g;
const REQUIREMENT = /\b[1-4]\s*(?:rk|bhk)\b/i;
const BUDGET = /budget|\b\d+(?:\.\d+)?\s*(?:-\s*\d+(?:\.\d+)?\s*)?(?:l|lac|lacs|lakh|lakhs|cr|crore)\b/i;
const REMARK_WORDS = /\b(?:call|called|calling|visit|visited|want|wants|need|needs|interested|not|no|only|after|before|busy|urgent|follow|whatsapp|loan|ready|looking|remark|budget|wrong|number|duplicate|husband|wife|morning|evening|tomorrow|today|sunday|monday|tuesday|wednesday|thursday|friday|saturday|hai|nahi|baad|chahiye|galat)\b/i;

function looksLikeName(value: string) {
  return /[a-z]{2}/i.test(value) && !/\d/.test(value) && value.trim().split(/\s+/).length <= 5 && !REMARK_WORDS.test(value);
}

/** Sorts the words around one mobile into name, requirement, budget and remark. */
function describeClient(before: string, after: string): Omit<UploadRow, "phone"> {
  const parts = [before.replace(/^\s*\d{1,4}\s*[.):-]*(?=\s|$)/, ""), after]
    .flatMap(side => side.split(/\t|\||;|,|\s{2,}|\s[-–:]\s?/))
    .map(part => part.replace(/^[\s.)(:,–-]+|[\s(:,–-]+$/g, "")).filter(part => /[a-z0-9]/i.test(part));
  const name = parts.find(looksLikeName);
  const rest = parts.filter(part => part !== name);
  const requirement = rest.find(part => REQUIREMENT.test(part));
  const budget = rest.find(part => part !== requirement && BUDGET.test(part));
  const notes = rest.filter(part => part !== requirement && part !== budget).join(", ");
  return {
    name: name ? tidyName(name) : "",
    ...(requirement ? { requirement: requirement.slice(0, 80) } : {}),
    ...(budget ? { budget: budget.replace(/^budget\s*[:-]?\s*/i, "").slice(0, 60) } : {}),
    ...(notes ? { notes: notes.slice(0, 300) } : {}),
  };
}

/** Rebuilds the lines of a PDF page from its loose pieces of text. */
export function linesFromPieces(pieces: { x: number; y: number; width?: number; text: string }[]) {
  const lines: { y: number; parts: { x: number; width?: number; text: string }[] }[] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(line.y - piece.y) <= 3) line.parts.push(piece);
    else lines.push({ y: piece.y, parts: [piece] });
  }
  return lines.map(line => {
    let text = "";
    let end = -Infinity;
    for (const part of line.parts.sort((a, b) => a.x - b.x)) {
      // Pieces close together are one cell ("ramesh   patil"); a wide gap is a new column.
      text += (text ? (part.x - end < 12 ? " " : "  ") : "") + part.text.trim().replace(/\s+/g, " ");
      end = part.width === undefined ? -Infinity : part.x + part.width;
    }
    return text;
  });
}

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
 * Finds clients in free text: pasted WhatsApp lists, CSV lines or text taken
 * from a PDF. One mobile on a line takes the rest of that line as its name and
 * details; several on one line each get the text before them. A mistyped number
 * is kept as it was written, so the partner sees it marked as not valid.
 */
export function rowsFromText(text: string): UploadRow[] {
  const rows: UploadRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const matches = [...line.matchAll(PHONE_IN_TEXT)];
    if (!matches.length) {
      const wrong = [...line.replace(DATE_LIKE, found => " ".repeat(found.length)).matchAll(NUMBER_LIKE)][0];
      if (wrong) rows.push({ phone: wrong[0].replace(/\D/g, ""), ...describeClient(line.slice(0, wrong.index), line.slice(wrong.index + wrong[0].length)) });
      continue;
    }
    if (matches.length === 1) {
      const [match] = matches;
      rows.push({ phone: cleanMobile(match![0]), ...describeClient(line.slice(0, match!.index), line.slice(match!.index + match![0].length)) });
      continue;
    }
    let cursor = 0;
    for (const match of matches) {
      const before = line.slice(cursor, match.index);
      cursor = match.index + match[0].length;
      rows.push({ name: /[a-z]/i.test(before) ? tidyName(before) : "", phone: cleanMobile(match[0]) });
    }
  }
  return dedupeRows(rows.filter(row => row.phone));
}

type Column = Exclude<keyof UploadRow, "repeats">;
const HEADER_HINTS: Record<Column, RegExp> = {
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
  const columns: Partial<Record<Column, number>> = {};
  if (hasHeader) {
    for (const key of Object.keys(HEADER_HINTS) as Column[]) {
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
  const pick = (row: string[], key: Column) => (columns[key] === undefined ? "" : row[columns[key]!] ?? "");
  const rows: UploadRow[] = [];
  for (const row of body) {
    const written = pick(row, "phone");
    // The mobile may sit in another cell, with the name typed under "Mobile".
    const phone = cleanMobile(written) || row.map(cleanMobile).find(Boolean) || (/\d{6,}/.test(written.replace(/[\s.+-]/g, "")) ? written.replace(/\D/g, "") : "");
    if (!phone) continue;
    const typedName = pick(row, "name");
    const name = /[a-z]{2}/i.test(typedName) ? typedName : /[a-z]{2}/i.test(written) ? written : "";
    const extra = (key: Column) => pick(row, key).slice(0, key === "notes" ? 300 : 80) || undefined;
    rows.push(Object.fromEntries(Object.entries({
      name: tidyName(name), phone,
      requirement: extra("requirement"), budget: extra("budget"), location: extra("location"), notes: extra("notes"),
    }).filter(([, value]) => value !== undefined)) as unknown as UploadRow);
  }
  return dedupeRows(rows);
}

/** Says what is wrong with a number that is not an Indian mobile. */
export function wrongNumberReason(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 10) return `Only ${digits.length} digit${digits.length === 1 ? "" : "s"}, ${10 - digits.length} missing`;
  if (digits.length > 10) return `${digits.length} digits, ${digits.length - 10} too many`;
  return "Mobile numbers start with 6, 7, 8 or 9";
}

export type UploadIssue = { name: string; phone: string; kind: "invalid" | "duplicate" | "already_yours" | "repeated"; detail?: string };
export const ISSUE_LABELS: Record<UploadIssue["kind"], string> = {
  invalid: "Wrong number", duplicate: "Duplicate, already with us", already_yours: "Already given by you", repeated: "Repeated in your list",
};
const ISSUE_ORDER: UploadIssue["kind"][] = ["invalid", "duplicate", "already_yours", "repeated"];

/** Everything in a list that was not simply added, worst first. */
export function uploadIssues(rows: (UploadRow & { result: CheckResult | "added" })[]): UploadIssue[] {
  const issues = rows.flatMap<UploadIssue>(row => [
    ...(row.result === "invalid" ? [{ name: row.name, phone: row.phone, kind: "invalid" as const, detail: wrongNumberReason(row.phone) }]
      : row.result === "duplicate" || row.result === "already_yours" ? [{ name: row.name, phone: row.phone, kind: row.result }] : []),
    ...(row.repeats ? [{ name: row.name, phone: row.phone, kind: "repeated" as const, detail: `${row.repeats + 1} times` }] : []),
  ]);
  return issues.sort((a, b) => ISSUE_ORDER.indexOf(a.kind) - ISSUE_ORDER.indexOf(b.kind));
}

export function parseIssues(value: unknown): UploadIssue[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => item && typeof item === "object" && ISSUE_ORDER.includes((item as UploadIssue).kind)
    ? [{ name: String((item as UploadIssue).name ?? ""), phone: String((item as UploadIssue).phone ?? ""), kind: (item as UploadIssue).kind, ...((item as UploadIssue).detail ? { detail: String((item as UploadIssue).detail) } : {}) }] : []);
}

/** One row per mobile; the first name found wins. */
export function dedupeRows(rows: UploadRow[]) {
  const seen = new Map<string, UploadRow>();
  for (const row of rows) {
    const existing = seen.get(row.phone);
    if (!existing) seen.set(row.phone, row);
    else seen.set(row.phone, { ...row, ...existing, name: existing.name || row.name, repeats: (existing.repeats ?? 0) + (row.repeats ?? 0) + 1 });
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
