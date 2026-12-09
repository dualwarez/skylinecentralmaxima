// Skyline Projection working assumptions; independent of the main deck.
export const PROJECTION_SOURCE = "https://chatgpt.com/share/6b17c561-0540-83ee-8f8a-70ad51bf6689";

export const INVENTORY = [
  { type: "1 RK", tower1: 17, tower2: 0, area: 3519, range: "207 sq ft" },
  { type: "1 BHK", tower1: 151, tower2: 110, area: 89305, range: "312–377 sq ft" },
  { type: "2 BHK", tower1: 0, tower2: 49, area: 23418, range: "459–555 sq ft" },
] as const;

export const TOWERS = [
  { name: "Tower 1", units: 168, area: 52824, refuge: "2 refuge flats", note: "Supplied drawing marks flat 9 as refuge on the 8th and 13th floors; both are excluded from the working inventory." },
  { name: "Tower 2", units: 159, area: 63418, refuge: "Refuge pending", note: "4 flats on floor 1, 5 on floor 2 and 150 on floors 3–17. Refuge deduction still requires drawing confirmation." },
] as const;

export type TeamRole = {
  id: string;
  role: string;
  salary: number;
  first: number;
  later: number;
};

export const TEAM: TeamRole[] = [
  { id: "site-head", role: "Site Head", salary: 60000, first: 1, later: 1 },
  { id: "closing-manager", role: "Closing Manager", salary: 45000, first: 1, later: 2 },
  { id: "sourcing-manager", role: "Sourcing Manager", salary: 35000, first: 1, later: 2 },
  { id: "telecaller", role: "Telecaller", salary: 25000, first: 2, later: 3 },
  { id: "mis", role: "MIS", salary: 30000, first: 1, later: 1 },
  { id: "crm", role: "CRM", salary: 30000, first: 1, later: 1 },
];

export type SalesPhase = {
  id: string;
  label: string;
  period: string;
  units: number;
  rate: number;
};

export const SALES_PHASES: SalesPhase[] = [
  { id: "phase-1", label: "Units 1–35", period: "Jan – Apr 2027", units: 35, rate: 9000 },
  { id: "phase-2", label: "Units 36–70", period: "May – Jul 2027", units: 35, rate: 9500 },
  { id: "phase-3", label: "Units 71–105", period: "Aug – Sep 2027", units: 35, rate: 10000 },
  { id: "phase-4", label: "Units 106–140", period: "Oct – Nov 2027", units: 35, rate: 10500 },
  { id: "phase-5", label: "Units 141–175", period: "Dec 2027 – Jan 2028", units: 35, rate: 11000 },
];

export const TOTAL_AREA = INVENTORY.reduce((sum, row) => sum + row.area, 0);
export const TOTAL_FLATS = INVENTORY.reduce((sum, row) => sum + row.tower1 + row.tower2, 0);

export type ProjectionInputs = {
  directPercent: number;
  revenuePercent: number;
  cpPayoutPercent: number;
  marketingPercent: number;
  phases: SalesPhase[];
};

export type ProjectionState = {
  inputs: ProjectionInputs;
  team: TeamRole[];
};

export const DEFAULTS: ProjectionInputs = {
  directPercent: 50,
  revenuePercent: 6,
  cpPayoutPercent: 3,
  marketingPercent: 1,
  phases: SALES_PHASES,
};

const nonNegative = (value: number, fallback = 0) => Number.isFinite(value) ? Math.max(0, value) : fallback;
const percent = (value: number, fallback: number) => Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback;

export function calculatePayroll(team: TeamRole[]) {
  const firstMonthly = team.reduce((sum, role) => sum + nonNegative(role.salary) * nonNegative(role.first), 0);
  const laterMonthly = team.reduce((sum, role) => sum + nonNegative(role.salary) * nonNegative(role.later), 0);
  return {
    firstMonthly,
    laterMonthly,
    annual: firstMonthly * 3 + laterMonthly * 9,
    firstHeadcount: team.reduce((sum, role) => sum + nonNegative(role.first), 0),
    laterHeadcount: team.reduce((sum, role) => sum + nonNegative(role.later), 0),
  };
}

export const FIRST_MONTHLY_PAYROLL = calculatePayroll(TEAM).firstMonthly;
export const LATER_MONTHLY_PAYROLL = calculatePayroll(TEAM).laterMonthly;
export const ANNUAL_PAYROLL = calculatePayroll(TEAM).annual;

export function calculateProjection(inputs: ProjectionInputs, team: TeamRole[] = TEAM) {
  const directPercent = percent(inputs.directPercent, DEFAULTS.directPercent);
  const revenuePercent = percent(inputs.revenuePercent, DEFAULTS.revenuePercent);
  const cpPayoutPercent = percent(inputs.cpPayoutPercent, DEFAULTS.cpPayoutPercent);
  const marketingPercent = percent(inputs.marketingPercent, DEFAULTS.marketingPercent);
  const phases = inputs.phases.map(phase => ({
    ...phase,
    units: nonNegative(phase.units),
    rate: nonNegative(phase.rate),
    area: TOTAL_AREA * nonNegative(phase.units) / TOTAL_FLATS,
  }));
  const units = phases.reduce((sum, phase) => sum + phase.units, 0);
  const targetArea = phases.reduce((sum, phase) => sum + phase.area, 0);
  const sales = phases.reduce((sum, phase) => sum + phase.area * phase.rate, 0);
  const revenue = sales * revenuePercent / 100;
  const cpPercent = 100 - directPercent;
  const cpSales = sales * cpPercent / 100;
  const cpPayout = cpSales * cpPayoutPercent / 100;
  const marketing = sales * marketingPercent / 100;
  const payroll = calculatePayroll(team);
  const expenses = payroll.annual + marketing + cpPayout;
  const profit = revenue - expenses;
  const contributionRate = (revenuePercent - marketingPercent - cpPayoutPercent * cpPercent / 100) / 100;
  const breakEvenSales = contributionRate > 0 ? payroll.annual / contributionRate : null;
  const averageRate = targetArea > 0 ? sales / targetArea : 10000;
  const fullValue = TOTAL_AREA * averageRate;
  const cpUnits = Math.round(units * cpPercent / 100);

  return {
    phases,
    fullValue,
    targetArea,
    sales,
    revenue,
    cpPercent,
    cpSales,
    cpPayout,
    marketing,
    payroll,
    expenses,
    profit,
    monthlyProfit: profit / 12,
    margin: revenue > 0 ? profit / revenue * 100 : null,
    units,
    soldPercent: units / TOTAL_FLATS * 100,
    cpUnits,
    directUnits: units - cpUnits,
    breakEvenSales,
    breakEvenInventoryPercent: breakEvenSales !== null && fullValue > 0 ? breakEvenSales / fullValue * 100 : null,
  };
}

export const SCENARIOS = [0, 30, 50, 60].map(directPercent => ({
  directPercent,
  label: `${100 - directPercent}:${directPercent}`,
  ...calculateProjection({ ...DEFAULTS, directPercent }),
}));

export function createDefaultProjectionState(): ProjectionState {
  return {
    inputs: { ...DEFAULTS, phases: SALES_PHASES.map(phase => ({ ...phase })) },
    team: TEAM.map(role => ({ ...role })),
  };
}

const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" ? value as Record<string, unknown> : null;
const safeNumber = (value: unknown, fallback: number) => typeof value === "number" && Number.isFinite(value) ? value : fallback;
const safeText = (value: unknown, fallback: string) => typeof value === "string" && value.trim() ? value.slice(0, 100) : fallback;

// Cloud data is treated as untrusted and normalized before it enters the calculator.
export function normalizeProjectionState(value: unknown): ProjectionState {
  const fallback = createDefaultProjectionState();
  const root = record(value);
  const rawInputs = record(root?.["inputs"]);
  const rawPhases = Array.isArray(rawInputs?.["phases"]) ? rawInputs["phases"] : [];
  const phases = SALES_PHASES.map((base, index) => {
    const phase = record(rawPhases[index]);
    return {
      ...base,
      period: safeText(phase?.["period"], base.period),
      units: nonNegative(safeNumber(phase?.["units"], base.units)),
      rate: nonNegative(safeNumber(phase?.["rate"], base.rate)),
    };
  });
  const rawTeam = Array.isArray(root?.["team"]) ? root["team"] : [];
  const team = rawTeam.slice(0, 50).flatMap((item, index) => {
    const role = record(item);
    if (!role) return [];
    return [{
      id: safeText(role["id"], `restored-role-${index + 1}`),
      role: safeText(role["role"], `Role ${index + 1}`),
      salary: nonNegative(safeNumber(role["salary"], 0)),
      first: nonNegative(safeNumber(role["first"], 0)),
      later: nonNegative(safeNumber(role["later"], 0)),
    }];
  });
  return {
    inputs: {
      directPercent: percent(safeNumber(rawInputs?.["directPercent"], DEFAULTS.directPercent), DEFAULTS.directPercent),
      revenuePercent: percent(safeNumber(rawInputs?.["revenuePercent"], DEFAULTS.revenuePercent), DEFAULTS.revenuePercent),
      cpPayoutPercent: percent(safeNumber(rawInputs?.["cpPayoutPercent"], DEFAULTS.cpPayoutPercent), DEFAULTS.cpPayoutPercent),
      marketingPercent: percent(safeNumber(rawInputs?.["marketingPercent"], DEFAULTS.marketingPercent), DEFAULTS.marketingPercent),
      phases,
    },
    team: team.length ? team : fallback.team,
  };
}

export const number = (value: number, decimals = 0) => value.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
export const lakh = (value: number) => `₹${number(value / 100000, 2)} L`;
export const crore = (value: number, decimals = 2) => `₹${number(value / 10000000, decimals)} Cr`;
export const money = (value: number) => Math.abs(value) >= 10000000 ? crore(value) : lakh(value);
