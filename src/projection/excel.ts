import * as XLSX from "xlsx";
import { calculateProjection, TOTAL_AREA, TOTAL_FLATS, type ProjectionState } from "./data";

type FormulaCell = XLSX.CellObject;
const formula = (f: string, v: number): FormulaCell => ({ t: "n", f, v });

export function buildProjectionExcel(state: ProjectionState): Blob {
  const result = calculateProjection(state.inputs, state.team);
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { CalcPr: { fullCalcOnLoad: true } } as XLSX.WBProps;

  const inputs = XLSX.utils.aoa_to_sheet([
    ["Skyline Projection — editable inputs", "Value"],
    ["Total working flats", TOTAL_FLATS],
    ["Total usable carpet (sq ft)", TOTAL_AREA],
    ["Skyline revenue (%)", state.inputs.revenuePercent],
    ["Marketing (% of property sales)", state.inputs.marketingPercent],
    ["Direct sales (%)", state.inputs.directPercent],
    ["CP sales (%)", formula("100-B6", result.cpPercent)],
    ["CP payout (% of CP sales)", state.inputs.cpPayoutPercent],
  ]);
  inputs["!cols"] = [{ wch: 38 }, { wch: 18 }];

  const salesRows: (string | number | FormulaCell)[][] = [["Phase", "Period", "Units", "Rate / sq ft", "Usable area", "Property sales"]];
  state.inputs.phases.forEach((phase, index) => {
    const row = index + 2;
    const area = TOTAL_AREA * phase.units / TOTAL_FLATS;
    salesRows.push([
      phase.label,
      phase.period,
      phase.units,
      phase.rate,
      formula(`Inputs!$B$3*C${row}/Inputs!$B$2`, area),
      formula(`E${row}*D${row}`, area * phase.rate),
    ]);
  });
  const salesTotalRow = state.inputs.phases.length + 2;
  salesRows.push(["Total", "", formula(`SUM(C2:C${salesTotalRow - 1})`, result.units), "", formula(`SUM(E2:E${salesTotalRow - 1})`, result.targetArea), formula(`SUM(F2:F${salesTotalRow - 1})`, result.sales)]);
  const sales = XLSX.utils.aoa_to_sheet(salesRows);
  sales["!cols"] = [{ wch: 18 }, { wch: 24 }, { wch: 12 }, { wch: 16 }, { wch: 18 }, { wch: 20 }];

  const teamRows: (string | number | FormulaCell)[][] = [["Role / member", "Salary / month", "Months 1–3 count", "Months 4–12 count", "First monthly cost", "Later monthly cost", "Annual cost"]];
  state.team.forEach(role => {
    const row = teamRows.length + 1;
    teamRows.push([
      role.role,
      role.salary,
      role.first,
      role.later,
      formula(`B${row}*C${row}`, role.salary * role.first),
      formula(`B${row}*D${row}`, role.salary * role.later),
      formula(`E${row}*3+F${row}*9`, role.salary * (role.first * 3 + role.later * 9)),
    ]);
  });
  const teamTotalRow = state.team.length + 2;
  teamRows.push([
    "Total",
    "",
    formula(`SUM(C2:C${teamTotalRow - 1})`, result.payroll.firstHeadcount),
    formula(`SUM(D2:D${teamTotalRow - 1})`, result.payroll.laterHeadcount),
    formula(`SUM(E2:E${teamTotalRow - 1})`, result.payroll.firstMonthly),
    formula(`SUM(F2:F${teamTotalRow - 1})`, result.payroll.laterMonthly),
    formula(`SUM(G2:G${teamTotalRow - 1})`, result.payroll.annual),
  ]);
  const team = XLSX.utils.aoa_to_sheet(teamRows);
  team["!cols"] = [{ wch: 26 }, { wch: 18 }, { wch: 19 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 18 }];

  const contribution = state.inputs.revenuePercent - state.inputs.marketingPercent - state.inputs.cpPayoutPercent * result.cpPercent / 100;
  const summaryRows: (string | number | FormulaCell)[][] = [
    ["Skyline Projection — formula summary", "Amount / result"],
    ["Property sales", formula(`'Sales Plan'!F${salesTotalRow}`, result.sales)],
    ["Skyline revenue", formula("B2*Inputs!B4/100", result.revenue)],
    ["CP payout", formula("B2*Inputs!B7/100*Inputs!B8/100", result.cpPayout)],
    ["Marketing", formula("B2*Inputs!B5/100", result.marketing)],
    ["Annual payroll", formula(`Team!G${teamTotalRow}`, result.payroll.annual)],
    ["Total expenses", formula("SUM(B4:B6)", result.expenses)],
    ["Profit before tax", formula("B3-B7", result.profit)],
    ["Monthly average profit", formula("B8/12", result.monthlyProfit)],
    ["Revenue margin", formula("IFERROR(B8/B3,0)", result.margin === null ? 0 : result.margin / 100)],
    ["Break-even property sales", formula(`IF(Inputs!B4-Inputs!B5-Inputs!B8*Inputs!B7/100<=0,0,B6/((Inputs!B4-Inputs!B5-Inputs!B8*Inputs!B7/100)/100))`, contribution > 0 ? result.payroll.annual / (contribution / 100) : 0)],
  ];
  const summary = XLSX.utils.aoa_to_sheet(summaryRows);
  summary["!cols"] = [{ wch: 34 }, { wch: 24 }];
  const marginCell = summary["B10"];
  if (marginCell) marginCell.z = "0.00%";
  for (let row = 2; row <= 9; row += 1) {
    const cell = summary[`B${row}`];
    if (cell) cell.z = "₹#,##0";
  }
  const breakEvenCell = summary["B11"];
  if (breakEvenCell) breakEvenCell.z = "₹#,##0";

  XLSX.utils.book_append_sheet(workbook, summary, "Summary");
  XLSX.utils.book_append_sheet(workbook, inputs, "Inputs");
  XLSX.utils.book_append_sheet(workbook, sales, "Sales Plan");
  XLSX.utils.book_append_sheet(workbook, team, "Team");
  const bytes = XLSX.write(workbook, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function deliverProjectionExcel(blob: Blob) {
  const filename = "skyline-projection-formulas.xlsx";
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Skyline Projection" });
      return;
    } catch (error) {
      if ((error as DOMException).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
