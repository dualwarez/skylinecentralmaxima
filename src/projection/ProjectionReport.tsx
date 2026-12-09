import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUpRight, CircleAlert, Download, FileSpreadsheet, Plus, RotateCcw, Trash2, TrendingUp } from "lucide-react";
import { IMG } from "@/deck/data";
import { DEFAULTS, INVENTORY, PROJECTION_SOURCE, TOWERS, TOTAL_AREA, TOTAL_FLATS, calculateProjection, createDefaultProjectionState, crore, lakh, money, number, type ProjectionInputs, type ProjectionState, type SalesPhase, type TeamRole } from "./data";
import { SavedScenarios } from "./SavedScenarios";
import "./projection.css";

const baselineState = createDefaultProjectionState();
const baseline = calculateProjection(baselineState.inputs, baselineState.team);

function Section({ id, number: index, title, subtitle, children }: { id: string; number: string; title: string; subtitle: string; children: ReactNode }) {
  return <section id={id} className="projection-section"><div className="projection-section-heading"><span>{index}</span><div><h2>{title}</h2><p>{subtitle}</p></div></div>{children}</section>;
}
function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="projection-metric"><span>{label}</span><strong>{value}</strong><p>{note}</p></div>;
}
function deliverFile(blob: Blob) {
  const filename = "skyline-projection-formulas.xlsx";
  const file = new File([blob], filename, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    void navigator.share({ files: [file], title: filename }).catch((error: unknown) => {
      if ((error as DOMException).name !== "AbortError") downloadBlob(blob, filename);
    });
    return;
  }
  downloadBlob(blob, filename);
}
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function ProjectionReport() {
  const [state, setState] = useState<ProjectionState>(() => createDefaultProjectionState());
  const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(createDefaultProjectionState()));
  const [excelBlob, setExcelBlob] = useState<Blob | null>(null);
  const [excelBusy, setExcelBusy] = useState(false);
  const { inputs, team } = state;
  const result = calculateProjection(inputs, team);
  const scenarios = [0, 30, 50, 60].map(directPercent => ({ directPercent, label: `${100 - directPercent}:${directPercent}`, ...calculateProjection({ ...inputs, directPercent }, team) }));
  const dirty = JSON.stringify(state) !== savedSnapshot;

  useEffect(() => setExcelBlob(null), [state]);

  function setInputs(patch: Partial<ProjectionInputs>) {
    setState(current => ({ ...current, inputs: { ...current.inputs, ...patch } }));
  }
  function updatePhase(id: string, patch: Partial<SalesPhase>) {
    setInputs({ phases: inputs.phases.map(phase => phase.id === id ? { ...phase, ...patch } : phase) });
  }
  function updateRole(id: string, patch: Partial<TeamRole>) {
    setState(current => ({ ...current, team: current.team.map(role => role.id === id ? { ...role, ...patch } : role) }));
  }
  function addRole() {
    setState(current => ({ ...current, team: [...current.team, { id: crypto.randomUUID(), role: "New role", salary: 30000, first: 1, later: 1 }] }));
  }
  function removeRole(id: string) {
    setState(current => ({ ...current, team: current.team.filter(role => role.id !== id) }));
  }
  function loadScenario(next: ProjectionState) {
    setState(next);
    setSavedSnapshot(JSON.stringify(next));
  }
  async function prepareExcel() {
    setExcelBusy(true);
    try {
      const { buildProjectionExcel } = await import("./excel");
      setExcelBlob(buildProjectionExcel(state));
    } finally {
      setExcelBusy(false);
    }
  }

  return <main className="skyline-projection">
    <header className="projection-header"><div className="projection-header-inner"><div className="projection-brand"><img src={IMG.skylineLogo} alt="Skyline" width={128} height={54} fetchPriority="high" /><span>BUSINESS INTELLIGENCE</span></div><span className="projection-report-tag">Interactive working projection · Dec 2026</span></div></header>
    <div className="projection-container">
      <div className="projection-intro"><div><p className="projection-eyebrow">RESIDENTIAL SALES · CONSOLIDATED REPORT</p><h1>Skyline <em>Projection.</em></h1><p className="projection-lead">Edit the plan, staffing and commercial assumptions. Every figure updates live, can be saved and exports with working Excel formulas.</p></div><a className="projection-jump" href="#calculator">Open the calculator <ArrowDown size={17} /></a></div>
      <div className="projection-notice"><CircleAlert size={20} /><p><strong>Working projection, not verified sellable inventory.</strong> The shared thread reports 327 flats and 1,16,242 sq ft. Tower 1 refuge is confirmed on the supplied drawing; Tower 2 refuge confirmation remains pending.</p></div>
      <div className="projection-hero"><div><p className="projection-eyebrow">JAN 2027 — JAN 2028</p><h2>Five release phases.<br /><em>One editable sales engine.</em></h2><p>{result.units} flats across five editable batches, with the rate and unit count of each phase flowing directly into profit.</p><div className="projection-hero-bottom"><span>Usable carpet only</span><span>Commercial excluded</span><span>Before tax</span></div></div><div className="projection-hero-profit"><span>Current annual net profit</span><strong>{money(result.profit)}</strong><p>{money(result.monthlyProfit)} monthly average · {number(result.margin ?? 0, 2)}% revenue margin</p><small>Not a guaranteed return. Additional operating costs excluded.</small></div></div>
      <div className="projection-metrics"><Metric label="Working inventory" value={`${TOTAL_FLATS} flats`} note="17 residential floors per tower" /><Metric label="Total usable carpet" value={number(TOTAL_AREA)} note="sq ft · thread-reported total" /><Metric label="Phase-plan property sales" value={crore(result.sales)} note={`${number(result.soldPercent, 2)}% proportional value estimate`} /><Metric label="Phase-plan bookings" value={`${result.units} flats`} note="Five editable batches · Jan 2027–Jan 2028" /></div>
      <nav className="projection-nav" aria-label="Report sections"><a href="#inventory">01 Inventory</a><a href="#economics">02 Economics</a><a href="#sales-plan">03 Sales plan</a><a href="#scenarios">04 Sales mix</a><a href="#team">05 Team</a><a href="#calculator">06 Calculator</a><a href="#conclusion">07 Conclusion</a></nav>

      <Section id="inventory" number="01" title="The residential opportunity" subtitle="Working inventory, with Tower 1 refuge deductions confirmed on the supplied drawing.">
        <div className="projection-towers">{TOWERS.map(tower => <article key={tower.name}><div><h3>{tower.name}</h3><span>{tower.refuge}</span></div><strong>{tower.units} <small>flats</small></strong><p>{number(tower.area)} sq ft · {crore(tower.area * 10000)}</p><small>{tower.note}</small></article>)}</div>
        <div className="projection-table-wrap"><table><caption>Configuration-wise residential inventory</caption><thead><tr><th>Configuration</th><th>Tower 1</th><th>Tower 2</th><th>Total flats</th><th>Usable carpet (sq ft)</th><th>Sales potential at ₹10,000</th></tr></thead><tbody>{INVENTORY.map(row => <tr key={row.type}><th>{row.type}<small>{row.range}</small></th><td>{row.tower1}</td><td>{row.tower2}</td><td>{row.tower1 + row.tower2}</td><td>{number(row.area)}</td><td>{crore(row.area * 10000)}</td></tr>)}</tbody><tfoot><tr><th>Total</th><td>168</td><td>159</td><td>{TOTAL_FLATS}</td><td>{number(TOTAL_AREA)}</td><td>{crore(TOTAL_AREA * 10000)}</td></tr></tfoot></table></div>
        <p className="projection-footnote">₹10,000 per sq ft applies only to usable carpet in this inventory reference. E.P./F.P., separately listed balcony, service slab, commercial areas and development charges are not included. Tower 1: flat 9 on floors 8 and 13 is marked refuge in the drawing.</p>
      </Section>

      <Section id="economics" number="02" title="Follow the money" subtitle="Commercial rates are editable below; every card and waterfall updates with them.">
        <div className="projection-economics"><div className="projection-rule"><span>01 / INCOME</span><strong>{number(inputs.revenuePercent, 1)}%</strong><h3>Skyline revenue</h3><p>On all property sales, whether CP-sourced or direct.</p></div><div className="projection-rule"><span>02 / ACQUISITION</span><strong>{number(inputs.cpPayoutPercent, 1)}%</strong><h3>Channel partner payout</h3><p>Only on CP-sourced sales. No external brokerage payout on direct sales.</p></div><div className="projection-rule"><span>03 / MARKETING</span><strong>{number(inputs.marketingPercent, 1)}%</strong><h3>Marketing allocation</h3><p>Of property sales value. At the current plan: {money(result.marketing)}.</p></div><div className="projection-rule"><span>04 / PEOPLE</span><strong>{money(result.payroll.annual)}</strong><h3>Annual payroll</h3><p>{result.payroll.firstHeadcount} people for months 1–3, then {result.payroll.laterHeadcount} for months 4–12.</p></div></div>
        <div className="projection-waterfall"><h3>Current sales mix · annual amounts</h3><div><span>Skyline revenue</span><strong>{money(result.revenue)}</strong></div><div><span>Less: CP payout</span><strong>− {money(result.cpPayout)}</strong></div><div><span>Less: marketing</span><strong>− {money(result.marketing)}</strong></div><div><span>Less: payroll</span><strong>− {money(result.payroll.annual)}</strong></div><div className="projection-net"><span>Projected profit before tax</span><strong>{money(result.profit)}</strong></div></div>
      </Section>

      <Section id="sales-plan" number="03" title="The five-phase release plan" subtitle="The same Jan 2027–Jan 2028 price steps as the discussion slide—now fully editable.">
        <div className="projection-table-wrap projection-editable-table"><table><caption>Edit units, timing or rate; area and sales value recalculate instantly</caption><thead><tr><th>Phase</th><th>Period</th><th>Units</th><th>Rate / usable sq ft</th><th>Usable area</th><th>Property sales</th></tr></thead><tbody>{result.phases.map((phase, index) => <tr key={phase.id}><th><span className="projection-phase-number">0{index + 1}</span>{phase.label}</th><td><input aria-label={`${phase.label} period`} type="text" value={phase.period} onChange={event => updatePhase(phase.id, { period: event.target.value })} /></td><td><input aria-label={`${phase.label} units`} type="number" min="0" max={TOTAL_FLATS} value={phase.units} onChange={event => updatePhase(phase.id, { units: Number(event.target.value) })} /></td><td><span className="projection-currency-input">₹<input aria-label={`${phase.label} rate`} type="number" min="0" step="100" value={phase.rate} onChange={event => updatePhase(phase.id, { rate: Number(event.target.value) })} /></span></td><td>{number(phase.area)} sq ft</td><td>{crore(phase.area * phase.rate)}</td></tr>)}</tbody><tfoot><tr><th>Current plan</th><td>Jan 2027 – Jan 2028</td><td>{result.units} flats</td><td>Avg. ₹{number(result.targetArea ? result.sales / result.targetArea : 0)}</td><td>{number(result.targetArea)} sq ft</td><td>{crore(result.sales)}</td></tr></tfoot></table></div>
        <p className="projection-footnote">Each phase receives a proportional share of usable carpet based on its flat count. This keeps the value estimate aligned with the working inventory rather than assuming one flat size.</p>
      </Section>

      <Section id="scenarios" number="04" title="The direct-sales advantage" subtitle="Same phase plan and payroll. A different source of bookings changes the outcome.">
        <div className="projection-scenarios">{scenarios.map(scenario => <article key={scenario.label} className={scenario.directPercent === inputs.directPercent ? "is-planning" : ""}><span>{scenario.directPercent === inputs.directPercent ? "CURRENT MIX" : "CP : DIRECT"}</span><h3>{scenario.label}</h3><p>CP {scenario.cpPercent}% · Direct {scenario.directPercent}%</p><div className="projection-bar"><span style={{ width: `${scenario.cpPercent}%` }} /><span style={{ width: `${scenario.directPercent}%` }} /></div><strong>{money(scenario.profit)}</strong><small>annual pre-tax profit</small><div className="projection-scenario-detail"><span>{money(scenario.monthlyProfit)} / month</span><span>{number(scenario.margin ?? 0, 2)}% margin</span></div></article>)}</div>
        <div className="projection-table-wrap"><table><caption>Annual sourcing comparison · ₹ crore unless stated</caption><thead><tr><th>Particulars</th>{scenarios.map(s => <th key={s.label}>CP:Direct {s.label}</th>)}</tr></thead><tbody>{[
          { label: "CP / direct flats (approx.)", values: scenarios.map(s => `${s.cpUnits} / ${s.directUnits}`) },
          { label: "Skyline revenue", values: scenarios.map(s => number(s.revenue / 10000000, 2)) },
          { label: "CP payout", values: scenarios.map(s => number(s.cpPayout / 10000000, 2)) },
          { label: "Marketing", values: scenarios.map(s => number(s.marketing / 10000000, 2)) },
          { label: "Annual payroll", values: scenarios.map(s => number(s.payroll.annual / 10000000, 2)) },
          { label: "Total expenses", values: scenarios.map(s => number(s.expenses / 10000000, 2)) },
        ].map(row => <tr key={row.label}><th>{row.label}</th>{row.values.map((value, index) => <td key={index}>{value}</td>)}</tr>)}</tbody><tfoot><tr><th>Annual pre-tax profit</th>{scenarios.map(s => <td key={s.label}>{number(s.profit / 10000000, 2)}</td>)}</tr></tfoot></table></div>
        <p className="projection-footnote">CP and direct sales are assumed to have equal average ticket sizes. Whole-unit sourcing allocations are illustrative; money is calculated from proportional usable area.</p>
      </Section>

      <Section id="team" number="05" title="Build the team you actually need" subtitle="Edit every role, salary and headcount—or add and remove members. Payroll updates everywhere.">
        <div className="projection-payroll"><Metric label="Months 1–3" value={lakh(result.payroll.firstMonthly)} note={`per month · ${result.payroll.firstHeadcount} people · ${lakh(result.payroll.firstMonthly * 3)} total`} /><Metric label="Months 4–12" value={lakh(result.payroll.laterMonthly)} note={`per month · ${result.payroll.laterHeadcount} people · ${lakh(result.payroll.laterMonthly * 9)} total`} /><Metric label="Annual salary cost" value={money(result.payroll.annual)} note="Calculated from the editable table below" /></div>
        <div className="projection-table-wrap projection-editable-table"><table><caption>Monthly salaries and 12-month staffing</caption><thead><tr><th>Role / member</th><th>Salary / person / month</th><th>Months 1–3</th><th>Months 4–12</th><th>Annual cost</th><th>Remove</th></tr></thead><tbody>{team.map(role => <tr key={role.id}><td><input aria-label="Role name" type="text" value={role.role} onChange={event => updateRole(role.id, { role: event.target.value })} /></td><td><span className="projection-currency-input">₹<input aria-label={`${role.role} salary`} type="number" min="0" step="1000" value={role.salary} onChange={event => updateRole(role.id, { salary: Number(event.target.value) })} /></span></td><td><input aria-label={`${role.role} months 1 to 3 count`} type="number" min="0" value={role.first} onChange={event => updateRole(role.id, { first: Number(event.target.value) })} /></td><td><input aria-label={`${role.role} months 4 to 12 count`} type="number" min="0" value={role.later} onChange={event => updateRole(role.id, { later: Number(event.target.value) })} /></td><td>{money(role.salary * (role.first * 3 + role.later * 9))}</td><td><button type="button" className="projection-remove" aria-label={`Remove ${role.role}`} onClick={() => removeRole(role.id)}><Trash2 size={15} /></button></td></tr>)}</tbody><tfoot><tr><th>Total</th><td>Phased payroll</td><td>{result.payroll.firstHeadcount} people</td><td>{result.payroll.laterHeadcount} people</td><td>{money(result.payroll.annual)}</td><td /></tr></tfoot></table></div>
        <button type="button" className="projection-add-button" onClick={addRole}><Plus size={16} /> Add role or member</button>
      </Section>

      <Section id="calculator" number="06" title="Test the commercial model" subtitle="Revenue, CP payout, direct-sales share and marketing are all editable.">
        <div className="projection-calculator"><div className="projection-inputs"><div className="projection-calculator-heading"><h3>Your assumptions</h3><button type="button" onClick={() => setState(createDefaultProjectionState())}><RotateCcw size={15} /> Reset all</button></div>
          <div className="projection-input-grid"><label htmlFor="projection-revenue">Skyline revenue (%)<input id="projection-revenue" type="number" min="0" max="100" step="0.1" value={inputs.revenuePercent} onChange={event => setInputs({ revenuePercent: Number(event.target.value) })} /></label><label htmlFor="projection-cp-payout">CP payout (% of CP sales)<input id="projection-cp-payout" type="number" min="0" max="100" step="0.1" value={inputs.cpPayoutPercent} onChange={event => setInputs({ cpPayoutPercent: Number(event.target.value) })} /></label></div>
          <label htmlFor="projection-direct">Direct sales contribution <strong>{inputs.directPercent}%</strong><input id="projection-direct" type="range" min="0" max="100" value={inputs.directPercent} onChange={event => setInputs({ directPercent: Number(event.target.value) })} /><small>Remaining {result.cpPercent}% is CP-sourced</small></label>
          <label htmlFor="projection-marketing">Marketing (% of property sales)<input id="projection-marketing" type="number" min="0" max="100" step="0.1" value={inputs.marketingPercent} onChange={event => setInputs({ marketingPercent: Number(event.target.value) })} /></label>
          <p>Sales phases and staffing are edited in their own live tables above. Reset restores the original five-phase plan and role-wise payroll.</p>
        </div><div className="projection-results" aria-live="polite" aria-atomic="true"><span className="projection-eyebrow">YOUR CURRENT OUTLOOK</span><div className="projection-result-main"><span>Projected profit before tax</span><strong data-testid="projection-profit">{money(result.profit)}</strong><p>{money(result.monthlyProfit)} monthly average · {result.margin === null ? "Margin not applicable" : `${number(result.margin, 2)}% revenue margin`}</p></div><dl><div><dt>Planned flats / usable carpet</dt><dd>{result.units} / {number(result.targetArea)} sq ft</dd></div><div><dt>Property sales</dt><dd>{crore(result.sales)}</dd></div><div><dt>Skyline revenue</dt><dd>{money(result.revenue)}</dd></div><div><dt>Channel partner payout</dt><dd>{money(result.cpPayout)}</dd></div><div><dt>Marketing</dt><dd>{money(result.marketing)}</dd></div><div><dt>Annual payroll</dt><dd>{money(result.payroll.annual)}</dd></div><div><dt>Total expenses</dt><dd>{money(result.expenses)}</dd></div><div><dt>Break-even property sales</dt><dd>{result.breakEvenSales === null ? "No positive contribution" : crore(result.breakEvenSales)}</dd></div></dl><p className="projection-results-note">{result.breakEvenInventoryPercent === null ? "This cost mix cannot cover payroll at the entered contribution rate." : `${number(result.breakEvenInventoryPercent, 2)}% of working inventory value to cover the included costs.`} Taxes, additional operating costs and cash-flow timing are excluded.</p></div></div>
      </Section>

      <Section id="conclusion" number="07" title="The conclusion" subtitle="A conditional business case, with an editable operating plan.">
        <div className="projection-conclusion"><TrendingUp size={30} /><h3>A viable working model.<br />Execution and verification come first.</h3><p>The current five-phase plan sells {result.units} flats, implying {crore(result.sales)} of property sales and {money(result.revenue)} of Skyline revenue. With the current payroll and marketing rules, a {result.cpPercent}:{inputs.directPercent} CP-to-direct mix projects {money(result.profit)} before tax and unbudgeted costs.</p><div className="projection-conclusion-points"><article><span>01</span><h4>Execute the 35-unit release rhythm</h4><p>Five editable batches carry the plan from Jan 2027 to Jan 2028, with a ₹500 rate step in the default case.</p></article><article><span>02</span><h4>Build direct sales alongside CP reach</h4><p>At the current assumptions, moving to 40:60 changes modeled annual profit by {money(calculateProjection({ ...inputs, directPercent: 60 }, team).profit - result.profit)}.</p></article><article><span>03</span><h4>Protect the cost assumptions</h4><p>Additional rent, tools, hospitality, travel, statutory costs and taxes need a separate approved budget.</p></article></div></div>
        <div className="projection-verification"><h3>Before treating this as a final business commitment</h3><ul><li>Verify Tower 2 refuge areas and reconcile the architect’s floor numbering; Tower 1 refuge is confirmed on the supplied drawing.</li><li>Confirm the residential inventory available to Skyline, usable areas and approved phase rates with the developer.</li><li>Confirm revenue entitlement, CP payout rules, marketing responsibility and collection/payment timing.</li><li>Budget additional operating costs and taxes; test the actual unit mix and phase absorption.</li></ul></div>
      </Section>

      <SavedScenarios state={state} dirty={dirty} onLoad={loadScenario} onSaved={() => setSavedSnapshot(JSON.stringify(state))} />

      <section className="projection-export"><div><FileSpreadsheet size={30} /><div><p className="projection-eyebrow">FORMULA-BASED EXCEL</p><h2>Take the working model with you.</h2><p>Download Summary, Inputs, Sales Plan and Team sheets. Change Excel inputs and the formulas recalculate sales, payroll and profit.</p></div></div><div className="projection-export-actions">{!excelBlob ? <button type="button" className="projection-primary-button" disabled={excelBusy} onClick={() => void prepareExcel()}><FileSpreadsheet size={17} /> {excelBusy ? "Preparing…" : "Prepare Excel"}</button> : <><button type="button" className="projection-primary-button" onClick={() => deliverFile(excelBlob)}><Download size={17} /> Download Excel</button><button type="button" className="projection-text-button" onClick={() => setExcelBlob(null)}>Changed something? Prepare again</button></>}<small>{excelBlob ? "Workbook ready · formulas included" : "Prepare the current calculation, then download."}</small></div></section>

      <footer className="projection-footer"><div><strong>Source & scope</strong><p>Consolidated from the supplied ChatGPT thread and now aligned to the five-phase discussion plan. Earlier ₹80 Cr example, 367-flat estimate, flat ₹54 L payroll and ₹80 L fixed marketing budget are superseded. The source calls the project “Om Rajlaxmi Infra · Shil Village, Thane”; its drawing identity must be reconciled with Central Maxima. The main presentation remains unchanged.</p></div><a href={PROJECTION_SOURCE} target="_blank" rel="noopener noreferrer">Read source thread <ArrowUpRight size={16} /></a><small>This page is unlisted, not password-protected. Anyone with its URL can open the calculator; Cloud sign-in is required only to save or reopen scenarios.</small></footer>
    </div>
  </main>;
}
