import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Building2, IndianRupee, LayoutGrid, LoaderCircle, LogOut, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IMG } from "@/deck/data";
import { LEAD_SOURCES, SOURCE_LABELS } from "./leads";
import { formatLakh } from "./partners";
import { formatArea, formatDate, floorLabel, STATUS_LABELS, type UnitStatus } from "./units";

type DevUnit = { id: string; tower: string; floor: number; unit_number: string; unit_type: string | null; carpet: number | null; status: UnitStatus };
type DevBooking = { unit: string | null; booked_on: string; value: number; received: number; via_partner: boolean };
export type DeveloperData = {
  units: DevUnit[];
  months: { month: string; bookings: number; value: number }[];
  totals: { bookings: number; value: number; received: number };
  visits: { today: number; week: number; month: number; total: number };
  stages: Record<string, number>;
  sources: Record<string, number>;
  recent: DevBooking[];
};

const NO_TYPE_LABEL = "Type not set";
const FUNNEL: { label: string; stages: string[]; tone: string }[] = [
  { label: "Enquiries", stages: ["new", "contacted", "interested", "visit_scheduled", "visited", "negotiation", "blocked", "sold", "lost"], tone: "new" },
  { label: "Negotiating", stages: ["negotiation"], tone: "negotiation" },
  { label: "Blocked", stages: ["blocked"], tone: "blocked" },
  { label: "Sold", stages: ["sold"], tone: "sold" },
];

export function monthLabel(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(year ?? 2026, (number ?? 1) - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

/** Sold, blocked and available units for each group, in the order they first appear. */
export function inventoryBy(units: DevUnit[], key: (unit: DevUnit) => string) {
  const groups = new Map<string, { total: number; available: number; blocked: number; booked: number }>();
  for (const unit of units) {
    const row = groups.get(key(unit)) ?? { total: 0, available: 0, blocked: 0, booked: 0 };
    row.total += 1;
    row[unit.status] += 1;
    groups.set(key(unit), row);
  }
  return [...groups].map(([name, counts]) => ({ name, ...counts }));
}

/** The builder's read-only view. Everything comes from one function that returns totals only. */
export function DeveloperDashboard({ name, onSignOut }: { name?: string; onSignOut?: () => Promise<void> }) {
  const [data, setData] = useState<DeveloperData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tower, setTower] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: result, error: loadError } = await supabase.rpc("crm_developer_dashboard");
    if (loadError) setError(loadError.message);
    else { setError(""); setData(result as unknown as DeveloperData); }
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => {
    const units = data?.units ?? [];
    return { units: units.length, available: units.filter(unit => unit.status === "available").length, blocked: units.filter(unit => unit.status === "blocked").length, sold: units.filter(unit => unit.status === "booked").length };
  }, [data]);
  const towers = useMemo(() => [...new Set((data?.units ?? []).map(unit => unit.tower))], [data]);
  const shownTower = tower || towers[0] || "";
  const floors = useMemo(() => {
    const map = new Map<number, DevUnit[]>();
    for (const unit of data?.units ?? []) if (unit.tower === shownTower) map.set(unit.floor, [...(map.get(unit.floor) ?? []), unit]);
    return [...map].sort((a, b) => b[0] - a[0]);
  }, [data, shownTower]);

  const maxMonth = Math.max(1, ...(data?.months ?? []).map(month => month.value));
  const funnel = FUNNEL.map(step => ({ ...step, count: step.stages.reduce((sum, stage) => sum + (data?.stages[stage] ?? 0), 0) }));
  const maxFunnel = Math.max(1, ...funnel.map(step => step.count));
  const sources = LEAD_SOURCES.map(source => ({ source, count: data?.sources[source] ?? 0 })).filter(row => row.count > 0).sort((a, b) => b.count - a.count);
  const collected = data && data.totals.value > 0 ? Math.round(data.totals.received / data.totals.value * 100) : 0;

  function inventoryTable(title: string, rows: ReturnType<typeof inventoryBy>) {
    return <table className="crm-mini-table"><thead><tr><th>{title}</th><th>Total</th><th>Available</th><th>Blocked</th><th>Sold</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.name}><th scope="row">{row.name}</th><td>{row.total}</td><td>{row.available}</td><td>{row.blocked}</td><td>{row.booked}</td></tr>)}</tbody></table>;
  }

  const content = <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">DEVELOPER DASHBOARD</p><h1>Your project, <em>sold unit by unit.</em></h1><p>Live inventory, bookings, collections and site visits from the sales office.</p></div>
      <button className="crm-icon-button" onClick={() => void load()} title="Refresh"><RefreshCw size={18} /></button></section>
    {error && <p className="crm-form-error" role="alert">{error}</p>}
    {!data ? (loading ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p> : null) : <>
      <section className="crm-stats crm-stats-4" aria-label="Summary">
        <article className="is-booked"><span>Units sold</span><strong>{totals.sold}</strong><small>of {totals.units} units</small></article>
        <article className="is-available"><span>Available</span><strong>{totals.available}</strong><small>{totals.blocked} blocked for clients</small></article>
        <article><span>Booked value</span><strong className="cp-money">{formatLakh(data.totals.value)}</strong><small>{data.totals.bookings} {data.totals.bookings === 1 ? "booking" : "bookings"} recorded</small></article>
        <article className="is-blocked"><span>Received</span><strong className="cp-money">{formatLakh(data.totals.received)}</strong><small>{collected}% of booked value</small></article>
      </section>

      <div className="crm-dash-grid">
        <section className="crm-inventory">
          <div className="crm-inventory-top"><div><h2><IndianRupee size={20} /> Bookings by month</h2><p>Agreement value, last 6 months</p></div></div>
          <div className="crm-funnel dv-months">{data.months.map(month => <div key={month.month} className="crm-funnel-row"><span>{monthLabel(month.month)}</span><div className="crm-funnel-bar"><span className="is-sold" style={{ width: `${month.value / maxMonth * 100}%` }} /></div><b>{month.bookings ? `${formatLakh(month.value)} · ${month.bookings}` : "—"}</b></div>)}</div>
        </section>
        <section className="crm-inventory">
          <div className="crm-inventory-top"><div><h2><BarChart3 size={20} /> Demand</h2><p>{data.visits.today} site visits today · {data.visits.week} in 7 days · {data.visits.month} in 30 days · {data.visits.total} in all</p></div></div>
          <div className="crm-funnel">{funnel.map(step => <div key={step.label} className="crm-funnel-row"><span>{step.label}</span><div className="crm-funnel-bar"><span className={`is-${step.tone}`} style={{ width: `${step.count / maxFunnel * 100}%` }} /></div><b>{step.count}</b></div>)}</div>
          {sources.length > 0 && <table className="crm-mini-table"><thead><tr><th>Where enquiries come from</th><th>Enquiries</th></tr></thead><tbody>{sources.map(row => <tr key={row.source}><th scope="row">{SOURCE_LABELS[row.source]}</th><td>{row.count}</td></tr>)}</tbody></table>}
        </section>
      </div>

      <section className="crm-inventory dv-gap">
        <div className="crm-inventory-top"><div><h2><LayoutGrid size={20} /> Inventory</h2><p>Hover or tap a unit for its type and carpet area</p></div>
          <div className="crm-segmented">{towers.map(item => <button key={item} className={item === shownTower ? "is-active" : ""} onClick={() => setTower(item)}>{item}</button>)}</div></div>
        <div className="crm-dash-grid">
          <div><div className="crm-legend" aria-hidden="true"><span className="is-available">Available</span><span className="is-blocked">Blocked</span><span className="is-booked">Sold</span></div>
            <div className="crm-stack-rows">{floors.map(([floor, units]) => <div key={floor} className="crm-stack-row"><span className="crm-stack-floor" title={floorLabel(floor)}>{floor === 0 ? "G" : floor}</span><div className="crm-stack-cells">{units.map(unit => { const text = [unit.unit_number, unit.unit_type, formatArea(unit.carpet), STATUS_LABELS[unit.status]].filter(Boolean).join(" · "); return <span key={unit.id} className={`crm-stack-cell dv-cell is-${unit.status}`} title={text}>{unit.unit_number}</span>; })}</div></div>)}</div></div>
          <div>{inventoryTable("Tower", inventoryBy(data.units, unit => unit.tower))}{inventoryTable("Type", inventoryBy(data.units, unit => unit.unit_type ?? NO_TYPE_LABEL).sort((a, b) => a.name.localeCompare(b.name)))}</div>
        </div>
      </section>

      <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2>Latest bookings</h2><p>Client details stay with the sales office</p></div></div>
        {!data.recent.length ? <p className="cp-empty">No bookings recorded yet. Each one will show here with its value and payment received.</p>
          : <table className="crm-mini-table"><thead><tr><th>Unit</th><th>Booked on</th><th>Value</th><th>Received</th><th>Through</th></tr></thead><tbody>{data.recent.map((row, index) => <tr key={index}><th scope="row">{row.unit ?? "Unit to be decided"}</th><td>{formatDate(row.booked_on)}</td><td>{formatLakh(row.value)}</td><td>{formatLakh(row.received)}</td><td>{row.via_partner ? "Channel partner" : "Direct"}</td></tr>)}</tbody></table>}
      </section>
    </>}
  </div>;

  if (!onSignOut) return content;
  return <main className="crm-app">
    <header className="crm-header">
      <div className="crm-header-brand"><img src={IMG.skylineLogo} alt="Skyline" /><span><Building2 size={15} /> CENTRAL MAXIMA</span></div>
      <div className="dv-who">{name}</div>
      <div className="crm-header-actions"><button onClick={() => void onSignOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button></div>
    </header>
    {content}
  </main>;
}
