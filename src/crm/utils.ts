import { z } from "zod";
import type { Enums } from "@/integrations/supabase/types";

export type CrmRole = Enums<"app_role">;
export const ROLE_VALUES = ["admin", "site_head", "closing_manager", "sourcing_manager", "tele_caller", "receptionist", "viewer", "developer", "manager", "sales"] as const satisfies readonly CrmRole[];
// Roles offered when creating or changing a login. "manager" and "sales" are
// older roles kept only so existing logins keep working.
export const CRM_ROLES: CrmRole[] = ["admin", "site_head", "closing_manager", "sourcing_manager", "tele_caller", "receptionist", "developer", "viewer"];
// When a login has more than one role, the first one in this order wins.
export const ROLE_PRIORITY: CrmRole[] = ["admin", "site_head", "manager", "closing_manager", "sales", "sourcing_manager", "tele_caller", "receptionist", "viewer", "developer", "channel_partner"];

export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, "User ID: 3–32 letters, numbers, dot, dash or underscore");
export const passwordSchema = z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters");

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

// The synthetic address is only an auth implementation detail. Employees never
// need an email inbox and an admin handles password resets.
export function emailForUsername(username: string) {
  return `${normalizeUsername(username)}@crm.local`;
}

/** Can block, sell and unblock units. */
export function canManageBookings(role: CrmRole | null) {
  return role === "admin" || role === "site_head" || role === "manager" || role === "closing_manager" || role === "sales";
}

/** Sees every lead, the team's numbers and approvals. */
export function isManagerRole(role: CrmRole | null) {
  return role === "admin" || role === "site_head" || role === "manager";
}

/** Can add leads, log calls and book visits. */
export function canWorkLeads(role: CrmRole | null) {
  return role !== null && role !== "viewer" && role !== "channel_partner" && role !== "developer";
}

/** Calls clients one at a time and never sees a full number in a list. */
export function hidesPhones(role: CrmRole | null) {
  return role === "tele_caller" || role === "sourcing_manager";
}

/** Tele Callers only call: which partner gave a client is not shown to them. */
export function hidesPartner(role: CrmRole | null) {
  return role === "tele_caller";
}

/** Registers channel partners and gives them logins. */
export function canManagePartners(role: CrmRole | null) {
  return role === "admin" || role === "site_head" || role === "manager" || role === "sourcing_manager";
}

export const roleLabels: Record<CrmRole, string> = {
  admin: "Admin · full access",
  site_head: "Site Head",
  closing_manager: "Closing Manager",
  sourcing_manager: "Sourcing Manager",
  tele_caller: "Tele Caller",
  receptionist: "Reception",
  viewer: "Viewer · read only",
  manager: "Manager (old role)",
  sales: "Sales (old role)",
  channel_partner: "Channel Partner",
  developer: "Developer · builder view",
};

/** What each designation can do, shown while creating a login. */
export const roleSummaries: Record<CrmRole, string> = {
  admin: "Everything, including logins, unit setup and deleting records.",
  site_head: "Whole-site dashboard, every employee in detail, every client, all partners and bookings.",
  closing_manager: "Hot clients and visits coming in with full details, clients at site, blocks, bookings and follow-ups.",
  sourcing_manager: "Own channel partners: registers them, gives logins, follows their clients and brokerage.",
  tele_caller: "Calling desk: who to call now, feedback, follow-ups and site visit booking.",
  receptionist: "Reception desk: visit codes, site visit form and check-in.",
  viewer: "Can look at units and activity. Cannot change anything.",
  developer: "The builder. Sales progress only: units sold, blocked and available. No money, enquiries or client details.",
  manager: "Older role, same as Site Head.",
  sales: "Older role, same as Closing Manager.",
  channel_partner: "Partner portal only. Created from the Partners screen.",
};

/** Turns "SM Test " into "sm.test" while the admin types. */
export function tidyUsername(value: string) {
  return value.toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+/, "").slice(0, 32);
}

const ROLE_SUFFIX: Partial<Record<CrmRole, string>> = { site_head: "head", closing_manager: "cm", sourcing_manager: "sm", tele_caller: "tc", receptionist: "desk", developer: "dev", admin: "admin", viewer: "view" };
/** "Ravi Kumar" as a Sourcing Manager becomes "ravi.sm", or "ravi.sm2" if that is taken. */
export function suggestUsername(fullName: string, role: CrmRole, taken: string[]) {
  const first = tidyUsername(fullName.trim().split(/\s+/)[0] ?? "").replace(/[._-]/g, "").slice(0, 20);
  if (!first) return "";
  const base = `${first}.${ROLE_SUFFIX[role] ?? "user"}`;
  let name = base;
  for (let n = 2; taken.includes(name); n += 1) name = `${base}${n}`;
  return name;
}

export function suggestPassword() {
  const words = ["Maxima", "Skyline", "Tower", "Central", "Thane", "Shil"];
  const marks = "@#%&";
  const bytes = crypto.getRandomValues(new Uint32Array(4));
  return `${words[bytes[0]! % words.length]}${marks[bytes[1]! % marks.length]}${words[bytes[2]! % words.length]!.toLowerCase()}${1000 + (bytes[3]! % 9000)}`;
}

/** One readable sentence from a server or validation error. */
export function errorText(cause: unknown, fallback = "Something went wrong. Please try again.") {
  const message = cause && typeof cause === "object" && "message" in cause ? String((cause as { message: unknown }).message) : "";
  if (message.trim().startsWith("[")) {
    try {
      const issues = JSON.parse(message) as { message?: string }[];
      const text = issues.map(issue => issue.message).filter(Boolean).join(". ");
      if (text) return text;
    } catch { /* not a validation list */ }
  }
  return message || fallback;
}

export const roleShortLabels: Record<CrmRole, string> = {
  admin: "Admin", site_head: "Site Head", closing_manager: "Closing Mgr", sourcing_manager: "Sourcing Mgr",
  tele_caller: "Tele Caller", receptionist: "Reception", viewer: "Viewer", manager: "Manager", sales: "Sales", channel_partner: "Partner", developer: "Developer",
};
