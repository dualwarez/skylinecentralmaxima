import { describe, expect, it } from "vitest";
import { brokerageFor, cleanMobile, linesFromPieces, parseIssues, parseSlabs, rowsFromTable, rowsFromText, tagDaysLeft, uploadIssues, wrongNumberReason } from "@/crm/partners";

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
      { name: "Ramesh Patil", phone: "9820012345", notes: "duplicate", repeats: 1 },
      { name: "Sunita", phone: "9876543210" },
      { name: "", phone: "9123456789" },
    ]);
  });

  it("sorts out a messy list with wrong, swapped and unnamed rows", () => {
    expect(rowsFromText([
      "Client list 2026", "Date: 22-12-2026  (TEST data)", "Sr  Client Name  Mobile No  Need  Remark",
      "1)  ramesh PATIL test  +91 99999-00021  1 bhk  budget 45 lakh, wants Sunday visit",
      "2  0 99999 00022  call after 6 pm, no answer in morning",
      "3.  99999.00023  Sunita Jadhav TEST  2BHK  husband name Mahesh, 60-65 L",
      "4  Imran Shaikh TEST  99999 0002  1 RK  whatsapp only",
      "5  TEST Kavita M.  999990002555  number galat ho sakta hai",
    ].join("\n"))).toEqual([
      { name: "Ramesh Patil Test", phone: "9999900021", requirement: "1 bhk", budget: "45 lakh", notes: "wants Sunday visit" },
      { name: "", phone: "9999900022", notes: "call after 6 pm, no answer in morning" },
      { name: "Sunita Jadhav Test", phone: "9999900023", requirement: "2BHK", budget: "60-65 L", notes: "husband name Mahesh" },
      { name: "Imran Shaikh Test", phone: "999990002", requirement: "1 RK", notes: "whatsapp only" },
      { name: "Test Kavita M.", phone: "999990002555", notes: "number galat ho sakta hai" },
    ]);
  });

  it("reports every number that was not added, with the reason", () => {
    const issues = uploadIssues([
      { name: "A", phone: "9999900021", result: "added", repeats: 2 }, { name: "B", phone: "9999900022", result: "duplicate" },
      { name: "", phone: "999990002", result: "invalid" }, { name: "D", phone: "9999900024", result: "already_yours" }, { name: "E", phone: "9999900025", result: "added" },
    ]);
    expect(issues.map(issue => [issue.kind, issue.detail])).toEqual([["invalid", "Only 9 digits, 1 missing"], ["duplicate", undefined], ["already_yours", undefined], ["repeated", "3 times"]]);
    expect(parseIssues(JSON.parse(JSON.stringify(issues)))).toEqual(issues);
    expect(parseIssues("x")).toEqual([]);
    expect(wrongNumberReason("999990002555")).toBe("12 digits, 2 too many");
    expect(wrongNumberReason("1234567890")).toBe("Mobile numbers start with 6, 7, 8 or 9");
  });

  it("does not mistake dates, prices or codes for mobiles", () => {
    expect(rowsFromText("Possession 31-12-2029\nPrice 45,00,000\nRERA P51700012345\n2026-12-22")).toEqual([]);
  });

  it("keeps wrong and swapped cells in sheets", () => {
    expect(rowsFromTable([["Name", "Mobile", "Remark"], ["9999900023", "Sunita", "swap"], ["Imran", "99999 0002", ""], ["", "9999900022", "call later"]]))
      .toEqual([{ name: "Sunita", phone: "9999900023", notes: "swap" }, { name: "Imran", phone: "999990002" }, { name: "", phone: "9999900022", notes: "call later" }]);
  });

  it("joins PDF pieces that sit slightly off the same line", () => {
    expect(linesFromPieces([{ x: 50, y: 700, text: "B" }, { x: 10, y: 701.6, text: "A" }, { x: 10, y: 670, text: "C" }])).toEqual(["A  B", "C"]);
    expect(linesFromPieces([{ x: 70, y: 700, width: 34, text: "ramesh" }, { x: 112, y: 700, width: 40, text: "PATIL" }, { x: 205, y: 700, width: 60, text: "9999900021" }])).toEqual(["ramesh PATIL  9999900021"]);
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
