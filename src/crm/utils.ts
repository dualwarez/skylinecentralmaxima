import { z } from "zod";
import type { Enums } from "@/integrations/supabase/types";

export type CrmRole = Enums<"app_role">;
export const ROLE_VALUES = ["admin", "site_head", "closing_manager", "sourcing_manager", "tele_caller", "receptionist", "viewer", "manager", "sales"] as const satisfies readonly CrmRole[];
// Roles offered when creating or changing a login. "manager" and "sales" are
// older roles kept only so existing logins keep working.
export const CRM_ROLES: CrmRole[] = ["admin", "site_head", "closing_manager", "sourcing_manager", "tele_caller", "receptionist", "viewer"];
// When a login has more than one role, the first one in this order wins.
export const ROLE_PRIORITY: CrmRole[] = ["admin", "site_head", "manager", "closing_manager", "sales", "sourcing_manager", "tele_caller", "receptionist", "viewer", "channel_partner"];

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
  return role !== null && role !== "viewer" && role !== "channel_partner";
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
};

export const roleShortLabels: Record<CrmRole, string> = {
  admin: "Admin", site_head: "Site Head", closing_manager: "Closing Mgr", sourcing_manager: "Sourcing Mgr",
  tele_caller: "Tele Caller", receptionist: "Reception", viewer: "Viewer", manager: "Manager", sales: "Sales", channel_partner: "Partner",
};
