import { z } from "zod";
import type { Enums } from "@/integrations/supabase/types";

export type CrmRole = Enums<"app_role">;
export const CRM_ROLES: CrmRole[] = ["admin", "manager", "sales", "viewer"];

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

export function canManageBookings(role: CrmRole | null) {
  return role === "admin" || role === "manager" || role === "sales";
}

export const roleLabels: Record<CrmRole, string> = {
  admin: "Admin · full access",
  manager: "Manager · bookings",
  sales: "Sales · bookings",
  viewer: "Viewer · read only",
};
