// Final shared-thread working assumptions; deliberately independent of deck/data.ts.
export const PROJECTION_SOURCE = "https://chatgpt.com/share/6b17c561-0540-83ee-8f8a-70ad51bf6689";
export const INVENTORY = [
  { type: "1 RK", tower1: 17, tower2: 0, area: 3519, range: "207 sq ft" },
  { type: "1 BHK", tower1: 151, tower2: 110, area: 89305, range: "312–377 sq ft" },
  { type: "2 BHK", tower1: 0, tower2: 49, area: 23418, range: "459–555 sq ft" },
] as const;
export const TOWERS = [
  { name: "Tower 1", units: 168, area: 52824, note: "17 residential floors; two series-09 refuge flats excluded (floors 8 & 13), as reported in the thread." },
  { name: "Tower 2", units: 159, area: 63418, note: "4 flats on floor 1, 5 on floor 2, 150 on floors 3–17. Refuge deduction still requires drawing confirmation." },
] as const;
export const TEAM = [
  { role: "Site Head", salary: 60000, first: 1, later: 1 },
  { role: "Closing Manager", salary: 45000, first: 1, later: 2 },
  { role: "Sourcing Manager", salary: 35000, first: 1, later: 2 },
  { role: "Telecaller", salary: 25000, first: 2, later: 3 },
  { role: "MIS", salary: 30000, first: 1, later: 1 },
  { role: "CRM", salary: 30000, first: 1, later: 1 },
] as const;
export const TOTAL_AREA = INVENTORY.reduce((sum, row) => sum + row.area, 0);
export const TOTAL_FLATS = INVENTORY.reduce((sum, row) => sum + row.tower1 + row.tower2, 0);
export const FIRST_MONTHLY_PAYROLL = TEAM.reduce((sum, row) => sum + row.salary * row.first, 0);
export const LATER_MONTHLY_PAYROLL = TEAM.reduce((sum, row) => sum + row.salary * row.later, 0);
export const ANNUAL_PAYROLL = FIRST_MONTHLY_PAYROLL * 3 + LATER_MONTHLY_PAYROLL * 9;
export const DEFAULTS = { rate: 10000, soldPercent: 50, directPercent: 50, marketingPercent: 1 };
export type ProjectionInputs = typeof DEFAULTS;
export function calculateProjection(inputs: ProjectionInputs) {
  const rate = Number.isFinite(inputs.rate) ? Math.max(0, inputs.rate) : DEFAULTS.rate;
  const bounded = (value: number, fallback: number) => Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback;
  const soldPercent = bounded(inputs.soldPercent, DEFAULTS.soldPercent);
  const directPercent = bounded(inputs.directPercent, DEFAULTS.directPercent);
  const marketingPercent = bounded(inputs.marketingPercent, DEFAULTS.marketingPercent);
  const fullValue = TOTAL_AREA * rate;
  const targetArea = TOTAL_AREA * soldPercent / 100;
  const sales = targetArea * rate;
  const revenue = sales * 0.06;
  const cpPercent = 100 - directPercent;
  const cpSales = sales * cpPercent / 100;
  const cpPayout = cpSales * 0.03;
  const marketing = sales * marketingPercent / 100;
  const expenses = ANNUAL_PAYROLL + marketing + cpPayout;
  const profit = revenue - expenses;
  const contributionRate = 0.06 - marketingPercent / 100 - 0.03 * cpPercent / 100;
  const breakEvenSales = contributionRate > 0 ? ANNUAL_PAYROLL / contributionRate : null;
  // Whole-unit counts are illustrative only; financial estimates use proportionate area.
  const units = Math.ceil(TOTAL_FLATS * soldPercent / 100);
  const cpUnits = Math.round(units * cpPercent / 100);
  return { fullValue, targetArea, sales, revenue, cpPercent, cpSales, cpPayout, marketing, expenses, profit,
    monthlyProfit: profit / 12, margin: revenue > 0 ? profit / revenue * 100 : null,
    units, cpUnits, directUnits: units - cpUnits, breakEvenSales,
    breakEvenInventoryPercent: breakEvenSales !== null && fullValue > 0 ? breakEvenSales / fullValue * 100 : null };
}
export const SCENARIOS = [0, 30, 50, 60].map(directPercent => ({
  directPercent, label: `${100 - directPercent}:${directPercent}`,
  ...calculateProjection({ ...DEFAULTS, directPercent }),
}));
export const number = (value: number, decimals = 0) => value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
export const lakh = (value: number) => `₹${number(value / 100000, 2)} L`;
export const crore = (value: number, decimals = 3) => `₹${number(value / 10000000, decimals)} Cr`;
