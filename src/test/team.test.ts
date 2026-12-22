import { describe, expect, it } from "vitest";
import { inventoryBy, monthLabel } from "@/crm/DeveloperDashboard";
import { quietPartners } from "@/crm/SourcingHome";
import { canManageBookings, canWorkLeads, errorText, passwordSchema, suggestPassword, suggestUsername, tidyUsername, usernameSchema } from "@/crm/utils";

describe("team logins", () => {
  it("turns what an admin types into a valid user ID", () => {
    expect(tidyUsername("SM Test")).toBe("sm.test");
    expect(usernameSchema.safeParse(tidyUsername("SM Test")).success).toBe(true);
    expect(tidyUsername(" .ravi@kumar ")).toBe("ravikumar.");
  });
  it("suggests a free user ID from the name and designation", () => {
    expect(suggestUsername("Ravi Kumar", "sourcing_manager", [])).toBe("ravi.sm");
    expect(suggestUsername("Ravi Kumar", "sourcing_manager", ["ravi.sm", "ravi.sm2"])).toBe("ravi.sm3");
    expect(suggestUsername("  ", "sourcing_manager", [])).toBe("");
  });
  it("generates passwords the server accepts", () => {
    for (let i = 0; i < 50; i += 1) expect(passwordSchema.safeParse(suggestPassword()).success).toBe(true);
  });
  it("shows a validation list as a sentence", () => {
    expect(errorText(new Error('[{"code":"x","message":"User ID: 3–32 letters","path":["username"]}]'))).toBe("User ID: 3–32 letters");
    expect(errorText(new Error("Admin access required"))).toBe("Admin access required");
    expect(errorText(null, "Fallback")).toBe("Fallback");
  });
  it("keeps the developer out of client work", () => {
    expect(canWorkLeads("developer")).toBe(false);
    expect(canManageBookings("developer")).toBe(false);
  });
});

describe("role dashboards", () => {
  it("counts inventory by group", () => {
    const unit = { id: "1", tower: "Tower 1", floor: 1, unit_number: "101", unit_type: "1 BHK", carpet: 400, status: "available" as const };
    expect(inventoryBy([unit, { ...unit, status: "booked" }], row => row.tower)).toEqual([{ name: "Tower 1", total: 2, available: 1, blocked: 0, booked: 1 }]);
    expect(monthLabel("2026-12")).toContain("26");
  });
  it("finds partners who went quiet, ignoring those without a login", () => {
    const now = Date.parse("2026-12-22T00:00:00Z");
    const partner = (id: string, user_id: string | null) => ({ id, user_id, status: "active", created_at: "2026-11-01T00:00:00Z" });
    const rows = quietPartners([partner("a", "u1"), partner("b", "u2"), partner("c", null)], [{ cp_id: "a", status: "added", created_at: "2026-12-20T00:00:00Z" }], now);
    expect(rows.map(row => row.id)).toEqual(["b"]);
  });
});
