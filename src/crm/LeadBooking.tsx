import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, LoaderCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Lead } from "./leads";
import { formatLakh, formatRupees, type Booking } from "./partners";

type UnitOption = { id: string; tower: string; unit_number: string; unit_type: string | null; status: string; customer_phone: string | null };

/**
 * Records a booking: the agreement value (for the partner's brokerage), the
 * unit, and the date. The database marks the client and the unit as sold.
 */
export function BookingPanel({ lead, busy, onSaved }: { lead: Lead; busy: boolean; onSaved: (message: string) => Promise<void> }) {
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [existing, setExisting] = useState<Booking[]>([]);
  const [unitId, setUnitId] = useState("");
  const [value, setValue] = useState("");
  const [paid, setPaid] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([
      supabase.rpc("crm_visible_units").select("id, tower, unit_number, unit_type, status, customer_phone").neq("status", "booked").order("tower").order("unit_number").limit(1000),
      supabase.from("crm_bookings").select("*").eq("lead_id", lead.id).order("booked_on", { ascending: false }),
    ]).then(([unitRes, bookingRes]) => {
      if (!active) return;
      const list = unitRes.data ?? [];
      setUnits([...list].sort((a, b) => a.tower.localeCompare(b.tower) || a.unit_number.localeCompare(b.unit_number, undefined, { numeric: true })));
      setExisting(bookingRes.data ?? []);
      // A unit blocked for this client is the obvious choice.
      const blocked = list.find(unit => unit.status === "blocked" && unit.customer_phone === lead.phone);
      if (blocked) setUnitId(blocked.id);
    });
    return () => { active = false; };
  }, [lead.id, lead.phone]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const amount = Number(value.replace(/[,\s₹]/g, ""));
    const received = paid.trim() ? Number(paid.replace(/[,\s₹]/g, "")) : 0;
    if (!Number.isFinite(amount) || amount < 100000) { setError("Enter the agreement value in rupees, e.g. 4500000."); return; }
    if (!Number.isFinite(received) || received < 0 || received > amount) { setError("Payment received must be between 0 and the agreement value."); return; }
    const unit = units.find(item => item.id === unitId);
    if (unit?.status === "blocked" && unit.customer_phone && unit.customer_phone !== lead.phone && !window.confirm(`${unit.tower} · ${unit.unit_number} is blocked for another client. Book it for ${lead.name} anyway?`)) return;
    setSaving(true); setError("");
    const { error: saveError } = await supabase.from("crm_bookings").insert({
      lead_id: lead.id, unit_id: unitId || null, agreement_value: amount, payment_received: received, booked_on: date, notes: notes.trim() || null,
    });
    setSaving(false);
    if (saveError) { setError(saveError.code === "23505" ? "This unit already has a booking." : saveError.message); return; }
    await onSaved(`${lead.name} booked${unit ? ` ${unit.tower} · ${unit.unit_number}` : ""} for ${formatLakh(amount)}.`);
  }

  return <div className="cp-booking-panel">
    {existing.map(booking => <p key={booking.id} className="cp-booked-line"><BadgeCheck size={16} /> Booked {booking.unit_label ?? "a unit"} on {new Date(booking.booked_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} for {formatLakh(booking.agreement_value)} · {formatRupees(booking.payment_received)} received</p>)}
    <form className="crm-lead-form" onSubmit={save}>
      <div className="crm-lead-grid">
        <label>Unit<select value={unitId} onChange={event => setUnitId(event.target.value)}>
          <option value="">Choose later</option>
          {units.map(unit => <option key={unit.id} value={unit.id}>{unit.tower} · {unit.unit_number}{unit.unit_type ? ` · ${unit.unit_type}` : ""}{unit.status === "blocked" ? (unit.customer_phone === lead.phone ? " · blocked for this client" : " · blocked") : ""}</option>)}
        </select></label>
        <label>Booking date<input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={event => setDate(event.target.value)} required /></label>
        <label>Agreement value (₹)<input value={value} onChange={event => setValue(event.target.value)} inputMode="numeric" required placeholder="e.g. 4500000" /></label>
        <label>Payment received so far (₹) <small>optional</small><input value={paid} onChange={event => setPaid(event.target.value)} inputMode="numeric" placeholder="e.g. 450000" /></label>
        <label className="crm-wide">Notes <small>optional</small><input value={notes} onChange={event => setNotes(event.target.value)} maxLength={500} placeholder="Offer given, parking, payment plan" /></label>
      </div>
      {lead.cp_id && <p className="crm-form-hint">This client is tagged to a channel partner. Their brokerage is worked out from this booking and released after 30% payment.</p>}
      {error && <p className="crm-form-error">{error}</p>}
      <button className="crm-primary-button" disabled={busy || saving}>{saving ? <LoaderCircle className="crm-spin" size={17} /> : <BadgeCheck size={17} />} Record booking</button>
    </form>
  </div>;
}
