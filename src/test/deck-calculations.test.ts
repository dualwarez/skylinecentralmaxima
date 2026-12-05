import { describe, expect, it } from "vitest";
import {
  UNIT_CONFIG,
  DESTINATION_CATEGORY_COUNTS,
  BOOKING_ENGINE,
  COMPETITORS,
  DEFAULT_RATE_PER_SQFT,
  DISTANCE_SORTED_DESTINATIONS,
  NEARBY_DESTINATIONS,
  TRAVEL_TIMES,
  calculateManpowerReserve,
  calculateSellThroughUnits,
  calculateUnitQuote,
} from "@/deck/data";

describe("developer discussion calculations", () => {
  it("counts all listed destinations by category without restricting them to a distance ring", () => {
    expect(DESTINATION_CATEGORY_COUNTS).toEqual({ Shopping: 5, Education: 6, Healthcare: 2, Rail: 3, Airport: 1 });
  });
  it("shows the measured Mumbra Station distance on connectivity and nearby destinations", () => {
    expect(TRAVEL_TIMES.find(row => row.place === "Mumbra Railway Station")?.km).toBe(8.6);
    expect(NEARBY_DESTINATIONS.find(row => row.name === "Mumbra Railway Station")?.km).toBe(8.6);
  });
  it("adds Dosti Foundation School at its measured 4.4 km road distance", () => {
    expect(NEARBY_DESTINATIONS.find(row => row.name === "Dosti Foundation School")?.km).toBe(4.4);
  });
  it("orders the complete nearby-destination list from nearest to farthest", () => {
    const distances = DISTANCE_SORTED_DESTINATIONS.map(row => row.km);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(distances).toHaveLength(17);
  });
  it("keeps only Arihant Avanti Palace among the Arihant competitors", () => {
    expect(COMPETITORS.filter(row => row.name.startsWith("Arihant")).map(row => row.name)).toEqual(["Arihant Avanti Palace"]);
  });
  it("uses the supplied monthly booking target of 35", () => {
    expect(BOOKING_ENGINE.monthlyTarget).toBe(35);
  });
  it("keeps the supplied channel partner target range at 15–20", () => {
    expect(BOOKING_ENGINE.channelPartnerRange).toEqual([15, 20]);
  });
  it("keeps the supplied digital target range at 10–15", () => {
    expect(BOOKING_ENGINE.digitalRange).toEqual([10, 15]);
  });
  it("keeps the supplied follow-up window at 24 hours", () => {
    expect(BOOKING_ENGINE.followUpHours).toBe(24);
  });
  it("reviews the operating pipeline every Monday", () => {
    expect(BOOKING_ENGINE.reviewDay).toBe("Monday");
  });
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