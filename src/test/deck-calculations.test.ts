import { describe, expect, it } from "vitest";
import {
  UNIT_CONFIG,
  DEFAULT_RATE_PER_SQFT,
  calculateManpowerReserve,
  calculateSellThroughUnits,
  calculateUnitQuote,
} from "@/deck/data";

describe("developer discussion calculations", () => {
  it("prices the supplied 244 sq ft 1 RK with ₹3 lakh development at ₹10,000 per sq ft", () => {
    const config = UNIT_CONFIG["1 RK"];
    expect(config.areasSqFt).toEqual([244]);
    expect(config.developmentChargeLakhs).toBe(3);
    expect(DEFAULT_RATE_PER_SQFT).toBe(10_000);
    expect(calculateUnitQuote(config.areasSqFt[0], DEFAULT_RATE_PER_SQFT, config.developmentChargeLakhs).totalRupees).toBe(2_740_000);
  });
  it("matches both supplied unit-price examples at ₹10,000 per sq ft", () => {
    expect(calculateUnitQuote(372, 10_000, 3).totalRupees).toBe(4_020_000);
    expect(calculateUnitQuote(556, 10_000, 4).totalRupees).toBe(5_960_000);
  });

  it("calculates the 70% sell-off target for 350 units", () => {
    expect(calculateSellThroughUnits(350, 70)).toBe(245);
  });

  it("uses the stated 3% manpower share of revenue", () => {
    expect(calculateManpowerReserve(1_000_000, 3)).toBe(30_000);
  });
});