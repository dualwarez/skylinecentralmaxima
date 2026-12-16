import { describe, expect, it } from "vitest";
import { canManageBookings, emailForUsername, normalizeUsername } from "@/crm/utils";

 describe("CRM access rules", () => {
  it("allows admin, manager and sales to manage bookings", () => {
    expect(canManageBookings("admin")).toBe(true);
    expect(canManageBookings("manager")).toBe(true);
    expect(canManageBookings("sales")).toBe(true);
  });

  it("keeps viewers and missing roles read-only", () => {
    expect(canManageBookings("viewer")).toBe(false);
    expect(canManageBookings(null)).toBe(false);
  });

  it("derives sign-in addresses from normalized user IDs without email lookup", () => {
    expect(normalizeUsername("  Ravi.Sales ")).toBe("ravi.sales");
    expect(emailForUsername("Admin")).toBe("admin@crm.local");
  });
});
