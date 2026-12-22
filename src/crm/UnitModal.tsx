import { maskPhone } from "./leads";
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, CalendarClock, LoaderCircle, Lock, LockOpen, Maximize2, Pencil, Undo2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { canManageBookings, type CrmRole } from "./utils";
import {
  EVENT_LABELS, LAYOUTS, NO_TYPE, STATUS_LABELS, UNIT_TYPES,
  actorName, floorLabel, formatArea, formatDate, formatWhen, isBlockExpired, todayIso, unitRooms, unitStatus,
  type BookingEvent, type Unit, type UnitStatus,
} from "./units";

const PHONE_PATTERN = /^\+?[\d\s-]{7,20}$/;

export function EventBadge({ action }: { action: string }) {
  return <span className={`crm-event-badge is-${action}`}>{EVENT_LABELS[action] ?? action}</span>;
}

type Props = {
  unit: Unit;
  role: CrmRole | null;
  userId: string | undefined;
  onClose: () => void;
  onChanged: (message: string) => Promise<void>;
};

export function UnitModal({ unit, role, userId, onClose, onChanged }: Props) {
  const status = unitStatus(unit);
  const rooms = useMemo(() => unitRooms(unit), [unit]);
  const isAdmin = role === "admin";
  const canAct = canManageBookings(role);
  const [customerName, setCustomerName] = useState(unit.customer_name ?? "");
  const [customerPhone, setCustomerPhone] = useState(unit.customer_phone ?? "");
  const [blockUntil, setBlockUntil] = useState("");
  const [history, setHistory] = useState<BookingEvent[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editType, setEditType] = useState(unit.unit_type ?? NO_TYPE);
  const [editArea, setEditArea] = useState(unit.carpet_area_sqft == null ? "" : String(unit.carpet_area_sqft));
  const [editLayout, setEditLayout] = useState(unit.layout ?? "");

  useEffect(() => {
    let active = true;
    void supabase.rpc("crm_visible_booking_events").eq("unit_id", unit.id).order("created_at", { ascending: false }).limit(10)
      .then(({ data }) => { if (active) setHistory(data ?? []); });
    return () => { active = false; };
  }, [unit.id]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [busy, onClose]);

  const lastBy = useMemo(() => {
    const action = status === "booked" ? "booked" : status === "blocked" ? "blocked" : null;
    const event = action ? history?.find(item => item.action === action) : undefined;
    if (event) return actorName(event, userId);
    const by = status === "booked" ? unit.booked_by : unit.blocked_by;
    if (by && by === userId) return "You";
    return history ? "Not recorded" : "…";
  }, [history, status, unit.booked_by, unit.blocked_by, userId]);

  const layout = unit.layout ? LAYOUTS[unit.layout] : undefined;
  const expired = isBlockExpired(unit);

  async function changeStatus(next: UnitStatus) {
    setError("");
    const name = customerName.trim() || null;
    const phone = customerPhone.trim() || null;
    if (next !== "available" && phone && !PHONE_PATTERN.test(phone)) { setError("Enter a valid phone number (digits, spaces, + or -)."); return; }
    if (next === "blocked" && !name) { setError("Enter the client's name to block this unit."); return; }
    if (next === "booked" && !window.confirm(`Mark ${unit.tower} · ${unit.unit_number} as SOLD?\n\nOnly an admin can undo a sale.`)) return;
    if (next === "available" && status === "booked" && !window.confirm(`Undo the sale of ${unit.tower} · ${unit.unit_number}? It will become available again. This is recorded in the history.`)) return;

    const now = new Date().toISOString();
    const patch: TablesUpdate<"crm_units"> =
      next === "blocked" ? { status: next, customer_name: name, customer_phone: phone, blocked_by: userId ?? null, blocked_at: now, block_until: blockUntil || null, updated_at: now }
      : next === "booked" ? { status: next, customer_name: name, customer_phone: phone, booked_by: userId ?? null, booked_at: now, block_until: null, updated_at: now }
      : { status: next, customer_name: null, customer_phone: null, booked_by: null, booked_at: null, blocked_by: null, blocked_at: null, block_until: null, updated_at: now };

    setBusy(true);
    const { data, error: saveError } = await supabase.from("crm_units").update(patch).eq("id", unit.id).eq("status", unit.status).select("id");
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    if (!data?.length) { await onChanged(`Someone else just changed ${unit.unit_number}. The list has been refreshed.`); return; }
    const done = next === "booked" ? "marked as sold" : next === "blocked" ? `blocked for ${name}` : status === "booked" ? "sale undone, now available" : "unblocked, now available";
    await onChanged(`${unit.tower} · ${unit.unit_number} ${done}.`);
  }

  async function saveDetails() {
    setError("");
    const area = editArea.trim() ? Number(editArea) : null;
    if (area !== null && (!Number.isFinite(area) || area <= 0 || area > 99999)) { setError("Carpet area must be a positive number."); return; }
    setBusy(true);
    const { error: saveError } = await supabase.from("crm_units").update({
      unit_type: editType === NO_TYPE ? null : editType,
      carpet_area_sqft: area,
      layout: editLayout || null,
      updated_at: new Date().toISOString(),
    }).eq("id", unit.id);
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    await onChanged(`Details saved for ${unit.tower} · ${unit.unit_number}.`);
  }

  const clientFields = <div className="crm-booking-fields">
    <label><span className="crm-label-row">Client name {status === "available" ? <small>required to block</small> : null}</span><input value={customerName} onChange={event => setCustomerName(event.target.value)} maxLength={100} placeholder="Client name" /></label>
    <label><span className="crm-label-row">Phone <small>optional</small></span><input value={customerPhone} onChange={event => setCustomerPhone(event.target.value)} maxLength={20} inputMode="tel" placeholder="Phone number" /></label>
    {status === "available" && <label><span className="crm-label-row">Block until <small>optional</small></span><input type="date" value={blockUntil} min={todayIso()} onChange={event => setBlockUntil(event.target.value)} /></label>}
  </div>;

  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div className="crm-booking-modal crm-unit-modal" role="dialog" aria-modal="true" aria-label={`${unit.tower} ${unit.unit_number}`}>
      <button type="button" className="crm-modal-close" onClick={onClose} aria-label="Close"><X /></button>
      <span className={`crm-modal-status is-${status}`}>{STATUS_LABELS[status].toUpperCase()} UNIT{expired ? " · BLOCK EXPIRED" : ""}</span>
      <h2>{unit.tower} · {unit.unit_number}</h2>

      <dl className="crm-unit-specs">
        <div><dt>Type</dt><dd>{unit.unit_type ?? "Not set"}</dd></div>
        <div><dt>Usable carpet</dt><dd>{formatArea(unit.carpet_area_sqft) ?? "Not set"}</dd></div>
        <div><dt>Floor</dt><dd>{floorLabel(unit.floor)}</dd></div>
        {unit.rera_carpet_sqft != null && <div><dt>RERA carpet</dt><dd>{formatArea(unit.rera_carpet_sqft)}</dd></div>}
        {unit.total_area_sqft != null && <div><dt>Total area</dt><dd>{formatArea(unit.total_area_sqft)}</dd></div>}
      </dl>

      {rooms.length > 0 && <table className="crm-room-table">
        <caption>Room sizes (as per developer plan)</caption>
        <tbody>{rooms.map((room, index) => <tr key={index}><th scope="row">{room.name}</th><td>{room.size}</td></tr>)}</tbody>
      </table>}

      {layout ? <figure className="crm-layout">
        <a href={layout.image} target="_blank" rel="noreferrer" title="Open full size"><img src={layout.image} alt={`${layout.label} layout for ${unit.unit_number}`} /><span><Maximize2 size={14} /> Full size</span></a>
        <figcaption>{layout.label}</figcaption>
      </figure> : <p className="crm-history-note">No layout added for this unit yet.{isAdmin ? " Use “Edit details” below or Unit setup." : ""}</p>}

      {status !== "available" && <dl className="crm-booking-details">
        <div><dt>Client</dt><dd>{unit.customer_name || "Not added"}</dd></div>
        <div><dt>Phone</dt><dd>{unit.customer_phone?.includes("*") ? maskPhone(unit.customer_phone) : unit.customer_phone ? <a href={`tel:${unit.customer_phone.replace(/[\s-]/g, "")}`}>{unit.customer_phone}</a> : "Not added"}</dd></div>
        <div><dt>{status === "booked" ? "Sold on" : "Blocked on"}</dt><dd>{(status === "booked" ? unit.booked_at : unit.blocked_at) ? formatWhen((status === "booked" ? unit.booked_at : unit.blocked_at)!) : "—"}</dd></div>
        <div><dt>{status === "booked" ? "Sold by" : "Blocked by"}</dt><dd>{lastBy}</dd></div>
        {status === "blocked" && <div><dt>Block until</dt><dd className={expired ? "is-expired" : ""}>{unit.block_until ? `${formatDate(unit.block_until)}${expired ? " · expired" : ""}` : "No end date"}</dd></div>}
      </dl>}

      {canAct && status === "available" && <>
        {clientFields}
        <div className="crm-modal-actions">
          <button type="button" className="crm-block-button" disabled={busy} onClick={() => void changeStatus("blocked")}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <Lock size={18} />} Block for client</button>
          <button type="button" className="crm-primary-button" disabled={busy} onClick={() => void changeStatus("booked")}><BadgeCheck size={18} /> Mark as Sold</button>
        </div>
      </>}
      {canAct && status === "blocked" && <>
        <p className="crm-history-note">Update the client details if needed, then mark as sold, or unblock to release the unit.</p>
        {clientFields}
        <div className="crm-modal-actions">
          <button type="button" className="crm-secondary-button" disabled={busy} onClick={() => void changeStatus("available")}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : <LockOpen size={18} />} Unblock</button>
          <button type="button" className="crm-primary-button" disabled={busy} onClick={() => void changeStatus("booked")}><BadgeCheck size={18} /> Mark as Sold</button>
        </div>
      </>}
      {status === "booked" && (isAdmin
        ? <button type="button" className="crm-secondary-button crm-wide" disabled={busy} onClick={() => void changeStatus("available")}><Undo2 size={18} /> Undo sale (admin)</button>
        : <p className="crm-viewer-note">This unit is sold. Only an admin can undo a sale.</p>)}
      {!canAct && status !== "booked" && <p className="crm-viewer-note">Your designation can view units only. A Closing Manager or the Site Head blocks and sells.</p>}

      {error && <p className="crm-form-error" role="alert">{error}</p>}

      {history && history.length > 0 && <section className="crm-unit-history" aria-label="Unit history">
        <h3><CalendarClock size={13} /> History</h3>
        <ol>{history.map(event => <li key={event.id}><EventBadge action={event.action} /><span>{actorName(event, userId)}{event.customer_name ? ` · ${event.customer_name}` : ""}</span><time dateTime={event.created_at}>{formatWhen(event.created_at)}</time></li>)}</ol>
      </section>}

      {isAdmin && <section className="crm-unit-edit">
        {!editing ? <button type="button" className="crm-link-button" onClick={() => setEditing(true)}><Pencil size={14} /> Edit details (admin)</button> : <>
          <h3>Unit details</h3>
          <div className="crm-booking-fields crm-edit-grid">
            <label>Type<select value={editType} onChange={event => setEditType(event.target.value)}><option value={NO_TYPE}>Not set</option>{UNIT_TYPES.map(type => <option key={type} value={type}>{type}</option>)}</select></label>
            <label>Usable carpet (sq ft)<input type="number" min="1" step="0.01" value={editArea} onChange={event => setEditArea(event.target.value)} placeholder="e.g. 312" /></label>
            <label>Layout<select value={editLayout} onChange={event => setEditLayout(event.target.value)}><option value="">No layout</option>{Object.entries(LAYOUTS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
          </div>
          <div className="crm-modal-actions">
            <button type="button" className="crm-secondary-button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
            <button type="button" className="crm-primary-button" disabled={busy} onClick={() => void saveDetails()}>Save details</button>
          </div>
        </>}
      </section>}
    </div>
  </div>;
}
