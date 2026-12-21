import { describe, expect, it } from "vitest";
import { brokerageFor, cleanMobile, parseSlabs, rowsFromTable, rowsFromText, tagDaysLeft } from "@/crm/partners";

describe("partner lists", () => {
  it("cleans Indian mobiles", () => {
    expect(cleanMobile("+91 98200 12345")).toBe("9820012345");
    expect(cleanMobile("09820012345")).toBe("9820012345");
    expect(cleanMobile("12345")).toBe("");
    expect(cleanMobile("5820012345")).toBe("");
  });

  it("reads pasted lists", () => {
    const rows = rowsFromText("1. ramesh patil - 98200 12345\nSunita 9876543210, 9123456789\n+91-9820012345 duplicate\nno number here");
    expect(rows).toEqual([
      { name: "Ramesh Patil", phone: "9820012345" },
      { name: "Sunita", phone: "9876543210" },
      { name: "", phone: "9123456789" },
    ]);
  });

  it("reads sheets with or without headings", () => {
    expect(rowsFromTable([["Sr", "Client Name", "Mobile No", "Budget"], [1, "Amit Shah", "9820012345", "50 L"], [2, "", "", ""]]))
      .toEqual([{ name: "Amit Shah", phone: "9820012345", budget: "50 L" }]);
    expect(rowsFromTable([["9820012345", "neha"], ["9876543210", "raj"]]))
      .toEqual([{ name: "Neha", phone: "9820012345" }, { name: "Raj", phone: "9876543210" }]);
  });
});

describe("brokerage", () => {
  const base = { cp_id: "a", agreement_value: 5_000_000, payment_received: 0, brokerage_pct_override: null, brokerage_status: "pending" };
  const b1 = { ...base, id: "1", booked_on: "2026-10-05" };
  const b2 = { ...base, id: "2", booked_on: "2026-10-12", payment_received: 1_500_000 };
  const b3 = { ...base, id: "3", booked_on: "2026-10-20" };
  const offer = { name: "Diwali", starts_on: "2026-10-01", ends_on: "2026-10-31", cp_ids: [], slabs: parseSlabs([{ min_bookings: 3, pct: 3 }, { min_bookings: 1, pct: 2.5 }]), active: true };

  it("uses default, partner rate and override", () => {
    expect(brokerageFor(b1, [b1], [], null, 2)).toMatchObject({ pct: 2, amount: 100000, state: "waiting" });
    expect(brokerageFor(b1, [b1], [], 2.25, 2).pct).toBe(2.25);
    expect(brokerageFor({ ...b1, brokerage_pct_override: 1 }, [b1], [offer], 2.25, 2).pct).toBe(1);
  });

  it("applies the best offer slab to all bookings in the window", () => {
    expect(brokerageFor(b1, [b1, b2], [offer], null, 2).pct).toBe(2.5);
    expect(brokerageFor(b1, [b1, b2, b3], [offer], null, 2).pct).toBe(3);
    expect(brokerageFor(b1, [b1, b2, b3], [offer], 4, 2).pct).toBe(4);
  });

  it("is ready at 30% payment", () => {
    expect(brokerageFor(b2, [b2], [], null, 2).state).toBe("ready");
    expect(brokerageFor({ ...b2, brokerage_status: "released" }, [b2], [], null, 2).state).toBe("released");
  });

  it("counts tag days", () => {
    expect(tagDaysLeft(new Date(Date.now() + 1.5 * 86_400_000).toISOString())).toBe(2);
    expect(tagDaysLeft("infinity")).toBe(Infinity);
    expect(tagDaysLeft(new Date(Date.now() - 1000).toISOString())).toBeNull();
  });
});
