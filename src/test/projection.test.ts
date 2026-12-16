import { describe, expect, it } from "vitest";
import { ANNUAL_PAYROLL, DEFAULTS, FIRST_MONTHLY_PAYROLL, LATER_MONTHLY_PAYROLL, SCENARIOS, TOTAL_AREA, TOTAL_FLATS, calculatePayroll, calculateProjection, createDefaultProjectionState, money } from "@/projection/data";

describe("interactive Skyline projection rules", () => {
  it("uses the revised thread inventory rather than the superseded 367-flat estimate", () => {
    expect(TOTAL_FLATS).toBe(327);
    expect(TOTAL_AREA).toBe(116242);
    expect(calculateProjection(DEFAULTS).fullValue).toBeCloseTo(TOTAL_AREA * 10000, 4);
  });
  it("uses the five actual 35-unit sales phases from Jan 2027 to Jan 2028", () => {
    expect(DEFAULTS.phases.map(phase => phase.units)).toEqual([35, 35, 35, 35, 35]);
    expect(DEFAULTS.phases.map(phase => phase.rate)).toEqual([9000, 9500, 10000, 10500, 11000]);
    expect(DEFAULTS.phases[0]?.period).toBe("Jan – Apr 2027");
    expect(DEFAULTS.phases[4]?.period).toBe("Dec 2027 – Jan 2028");
    expect(calculateProjection(DEFAULTS).units).toBe(175);
  });
  it("calculates phase sales from proportional usable area and each editable phase rate", () => {
    const result = calculateProjection(DEFAULTS);
    expect(result.targetArea).toBeCloseTo(116242 * 175 / 327, 6);
    expect(result.sales).toBeCloseTo(result.targetArea * 10000, 4);
    expect(result.phases).toHaveLength(5);
  });
  it("recalculates property sales when a phase unit count changes", () => {
    const inputs = createDefaultProjectionState().inputs;
    inputs.phases[0]!.units = 40;
    expect(calculateProjection(inputs).units).toBe(180);
    expect(calculateProjection(inputs).sales).toBeGreaterThan(calculateProjection(DEFAULTS).sales);
  });
  it("calculates payroll using editable first-three and next-nine-month staffing", () => {
    expect(FIRST_MONTHLY_PAYROLL).toBe(250000);
    expect(LATER_MONTHLY_PAYROLL).toBe(355000);
    expect(ANNUAL_PAYROLL).toBe(3945000);
  });
  it("recalculates annual payroll when salary and both staff counts change", () => {
    const team = [{ id: "custom", role: "Custom role", salary: 50000, first: 2, later: 4 }];
    expect(calculatePayroll(team).annual).toBe(2100000);
    expect(calculateProjection(DEFAULTS, team).payroll.annual).toBe(2100000);
  });
  it("earns the editable revenue rate on all property sales", () => {
    expect(calculateProjection(DEFAULTS).revenue).toBeCloseTo(calculateProjection(DEFAULTS).sales * 0.06, 4);
    expect(calculateProjection({ ...DEFAULTS, revenuePercent: 7 }).revenue).toBeCloseTo(calculateProjection(DEFAULTS).sales * 0.07, 4);
  });
  it("allocates marketing at 1% of property sales, not of Skyline revenue", () => {
    expect(calculateProjection(DEFAULTS).marketing).toBeCloseTo(calculateProjection(DEFAULTS).sales * 0.01, 4);
  });
  it("pays the editable CP rate only on channel-partner sales, with zero payout for direct sales", () => {
    expect(calculateProjection(DEFAULTS).cpPayout).toBeCloseTo(calculateProjection(DEFAULTS).sales * 0.5 * 0.03, 4);
    expect(calculateProjection({ ...DEFAULTS, directPercent: 100 }).cpPayout).toBe(0);
    expect(calculateProjection({ ...DEFAULTS, cpPayoutPercent: 4 }).cpPayout).toBeCloseTo(calculateProjection(DEFAULTS).sales * 0.5 * 0.04, 4);
  });
  it.each([0, 30, 50, 60])("keeps the %s%% direct-sales scenario on the same sales and payroll", directPercent => {
    const result = calculateProjection({ ...DEFAULTS, directPercent });
    expect(result.sales).toBe(calculateProjection(DEFAULTS).sales);
    expect(result.payroll.annual).toBe(ANNUAL_PAYROLL);
    expect(result.cpUnits + result.directUnits).toBe(175);
  });
  it("keeps all four comparison scenarios available", () => {
    expect(SCENARIOS.map(scenario => scenario.directPercent)).toEqual([0, 30, 50, 60]);
  });
  it("finds break-even from payroll divided by contribution after variable costs", () => {
    expect(calculateProjection(DEFAULTS).breakEvenSales).toBeCloseTo(3945000 / 0.035, 4);
  });
  it("retains payroll losses with no phase sales and avoids invalid margins", () => {
    const inputs = { ...DEFAULTS, phases: DEFAULTS.phases.map(phase => ({ ...phase, units: 0 })) };
    const result = calculateProjection(inputs);
    expect(result.profit).toBe(-3945000);
    expect(result.margin).toBeNull();
  });
  it("does not claim break-even when variable costs consume all revenue", () => {
    expect(calculateProjection({ ...DEFAULTS, marketingPercent: 6 }).breakEvenSales).toBeNull();
  });
  it("formats amounts of at least one crore in crores", () => {
    expect(money(16397350)).toBe("₹1.64 Cr");
    expect(money(3945000)).toBe("₹39.45 L");
  });
});
