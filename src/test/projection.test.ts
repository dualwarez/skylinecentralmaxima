import { describe, expect, it } from "vitest";
import { ANNUAL_PAYROLL, DEFAULTS, FIRST_MONTHLY_PAYROLL, LATER_MONTHLY_PAYROLL, SCENARIOS, TOTAL_AREA, TOTAL_FLATS, calculateProjection } from "@/projection/data";

describe("final shared-thread projection rules", () => {
  it("uses the revised thread inventory rather than the superseded 367-flat estimate", () => {
    expect(TOTAL_FLATS).toBe(327);
    expect(TOTAL_AREA).toBe(116242);
    expect(calculateProjection(DEFAULTS).fullValue).toBe(1162420000);
  });
  it("targets 50% proportional inventory in 12 months, with approximate whole units", () => {
    const result = calculateProjection(DEFAULTS);
    expect(result.sales).toBe(581210000);
    expect(result.targetArea).toBe(58121);
    expect(result.units).toBe(164);
  });
  it("calculates payroll using the requested first-three and next-nine-month staffing", () => {
    expect(FIRST_MONTHLY_PAYROLL).toBe(250000);
    expect(LATER_MONTHLY_PAYROLL).toBe(355000);
    expect(ANNUAL_PAYROLL).toBe(3945000);
  });
  it("earns 6% revenue on all property sales", () => {
    expect(calculateProjection(DEFAULTS).revenue).toBe(34872600);
  });
  it("allocates marketing at 1% of property sales, not of Skyline revenue", () => {
    expect(calculateProjection(DEFAULTS).marketing).toBe(5812100);
  });
  it("pays 3% only on channel-partner sales, with zero payout for fully direct sales", () => {
    expect(calculateProjection(DEFAULTS).cpPayout).toBe(8718150);
    expect(calculateProjection({ ...DEFAULTS, directPercent: 100 }).cpPayout).toBe(0);
  });
  it.each([[0, 7679200], [30, 12910090], [50, 16397350], [60, 18140980]])("matches final annual profit at %s%% direct sales", (directPercent, profit) => {
    expect(calculateProjection({ ...DEFAULTS, directPercent }).profit).toBeCloseTo(profit, 4);
  });
  it("keeps rounded source counts within the rounded annual booking target", () => {
    for (const scenario of SCENARIOS) expect(scenario.cpUnits + scenario.directUnits).toBe(164);
  });
  it("finds break-even from payroll divided by contribution after variable costs", () => {
    expect(calculateProjection(DEFAULTS).breakEvenSales).toBeCloseTo(3945000 / 0.035, 4);
  });
  it("retains payroll losses with no sales and avoids invalid margins", () => {
    const result = calculateProjection({ ...DEFAULTS, soldPercent: 0 });
    expect(result.profit).toBe(-3945000);
    expect(result.margin).toBeNull();
  });
  it("does not claim break-even when variable costs consume all revenue", () => {
    expect(calculateProjection({ ...DEFAULTS, marketingPercent: 6 }).breakEvenSales).toBeNull();
  });
});
