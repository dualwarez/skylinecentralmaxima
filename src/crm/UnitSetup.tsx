import { useMemo, useState } from "react";
import { CheckCircle2, LoaderCircle, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LAYOUTS, NO_TYPE, UNIT_TYPES, flatPosition, type Unit } from "./units";

type Row = { key: string; tower: string; position: string; units: Unit[]; type: string; area: string; layout: string; mixed: boolean };
type Draft = { type: string; area: string; layout: string };

function common<T>(values: T[]): { value: T | undefined; mixed: boolean } {
  const unique = [...new Set(values)];
  return { value: unique.length === 1 ? unique[0] : undefined, mixed: unique.length > 1 };
}

function buildRows(units: Unit[]): Row[] {
  const map = new Map<string, Unit[]>();
  for (const unit of units) {
    const key = `${unit.tower}|${flatPosition(unit)}`;
    map.set(key, [...(map.get(key) ?? []), unit]);
  }
  return [...map.entries()]
    .map(([key, group]) => {
      const [tower = "", position = ""] = key.split("|");
      const type = common(group.map(unit => unit.unit_type ?? NO_TYPE));
      const area = common(group.map(unit => unit.carpet_area_sqft == null ? "" : String(unit.carpet_area_sqft)));
      const layout = common(group.map(unit => unit.layout ?? ""));
      return { key, tower, position, units: group, type: type.value ?? NO_TYPE, area: area.value ?? "", layout: layout.value ?? "", mixed: type.mixed || area.mixed || layout.mixed };
    })
    .sort((a, b) => a.tower.localeCompare(b.tower, undefined, { numeric: true }) || a.position.localeCompare(b.position, undefined, { numeric: true }));
}

export function UnitSetupPanel({ units, onSaved }: { units: Unit[]; onSaved: () => Promise<void> }) {
  const rows = useMemo(() => buildRows(units), [units]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingKey, setSavingKey] = useState("");
  const [message, setMessage] = useState("");
  const towers = [...new Set(rows.map(row => row.tower))];
  const missing = units.filter(unit => !unit.unit_type || unit.carpet_area_sqft == null).length;

  function draftFor(row: Row): Draft {
    return drafts[row.key] ?? { type: row.type, area: row.area, layout: row.layout };
  }

  function update(row: Row, patch: Partial<Draft>) {
    setDrafts(current => ({ ...current, [row.key]: { ...draftFor(row), ...patch } }));
  }

  async function save(row: Row) {
    const draft = draftFor(row);
    const area = draft.area.trim() ? Number(draft.area) : null;
    if (area !== null && (!Number.isFinite(area) || area <= 0 || area > 99999)) { setMessage(`Flat ${row.position} in ${row.tower}: carpet area must be a positive number.`); return; }
    setSavingKey(row.key); setMessage("");
    const { error } = await supabase.from("crm_units").update({
      unit_type: draft.type === NO_TYPE ? null : draft.type,
      carpet_area_sqft: area,
      layout: draft.layout || null,
      updated_at: new Date().toISOString(),
    }).in("id", row.units.map(unit => unit.id));
    setSavingKey("");
    if (error) { setMessage(error.message); return; }
    setDrafts(current => { const next = { ...current }; delete next[row.key]; return next; });
    setMessage(`Saved flat ${row.position} in ${row.tower} for ${row.units.length} units.`);
    await onSaved();
  }

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">ADMIN · UNIT SETUP</p><h1>Set each flat <em>once.</em></h1><p>Pick the type, usable carpet area and layout for each flat position. It applies to that flat on every floor. Single units can still be changed from their popup.</p></div></section>
    <section className="crm-stats crm-stats-2" aria-label="Setup progress">
      <article><span>Units with details</span><strong>{units.length - missing}</strong><small>of {units.length} units</small></article>
      <article className={missing ? "is-blocked" : "is-available"}><span>Still missing</span><strong>{missing}</strong><small>type or carpet area not set</small></article>
    </section>
    {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}</p>}
    {towers.map(tower => <section key={tower} className="crm-inventory crm-setup">
      <header className="crm-tower-head"><h3>{tower}</h3><span>{rows.filter(row => row.tower === tower).length} flat positions</span></header>
      <div className="crm-setup-table">
        <div className="crm-setup-head"><span>Flat</span><span>Units</span><span>Type</span><span>Usable carpet (sq ft)</span><span>Layout</span><span /></div>
        {rows.filter(row => row.tower === tower).map(row => {
          const draft = draftFor(row);
          const dirty = !!drafts[row.key];
          return <div key={row.key} className={`crm-setup-row${dirty ? " is-dirty" : ""}`}>
            <strong>Flat {row.position}</strong>
            <span>{row.units.length} {row.units.length === 1 ? "unit" : "units"}{row.mixed && !dirty ? <small>mixed values</small> : null}</span>
            <select aria-label={`Type for flat ${row.position}`} value={draft.type} onChange={event => update(row, { type: event.target.value })}><option value={NO_TYPE}>Not set</option>{UNIT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</select>
            <input aria-label={`Carpet area for flat ${row.position}`} type="number" min="1" step="0.01" value={draft.area} onChange={event => update(row, { area: event.target.value })} placeholder="e.g. 312" />
            <select aria-label={`Layout for flat ${row.position}`} value={draft.layout} onChange={event => update(row, { layout: event.target.value })}><option value="">No layout</option>{Object.entries(LAYOUTS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select>
            <button className="crm-primary-button" disabled={!dirty || savingKey === row.key} onClick={() => void save(row)}>{savingKey === row.key ? <LoaderCircle className="crm-spin" size={16} /> : <Save size={16} />} Save</button>
          </div>;
        })}
      </div>
    </section>)}
  </div>;
}
