import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Building, Building2, Check, CheckCircle2, Clipboard, History, KeyRound, LayoutGrid, LoaderCircle, LogOut, Presentation, RefreshCw, Search, ShieldCheck, Sparkles, UserPlus, Users, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { IMG } from "@/deck/data";
import { useCrmAuth } from "./auth";
import { createEmployee, deleteEmployee, listEmployees, parseEmployeeCommand, resetEmployeePassword, updateEmployeeRole } from "./admin.functions";
import { CRM_ROLES, canManageBookings, roleLabels, type CrmRole } from "./utils";
import "./crm.css";

type Unit = Tables<"crm_units">;
type BookingEvent = Tables<"crm_booking_events">;
type CrmTab = "units" | "activity" | "team";
type Employee = { id: string; username: string; created_at: string; role: CrmRole };
type Credentials = { username: string; password: string; role: CrmRole };
type UnitView = "cards" | "chart";
type FloorGroup = { floor: number; units: Unit[]; available: number };
type TowerGroup = { tower: string; floors: FloorGroup[]; available: number; booked: number };

const VIEW_STORAGE_KEY = "crm-unit-view";

const HISTORY_UNAVAILABLE = "Booking history is not set up yet.";

function formatWhen(value: string) {
  return new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function actorName(event: BookingEvent, currentUserId: string | undefined) {
  if (event.actor_id && event.actor_id === currentUserId) return "You";
  return event.actor_username ?? "A team member";
}

function EventBadge({ action }: { action: string }) {
  return <span className={`crm-event-badge ${action === "booked" ? "is-booked" : "is-released"}`}>{action === "booked" ? "Booked" : "Made available"}</span>;
}

function floorLabel(floor: number) {
  return floor === 0 ? "Ground floor" : `Floor ${floor}`;
}

function groupByTowerAndFloor(units: Unit[]): TowerGroup[] {
  const towers = new Map<string, Map<number, Unit[]>>();
  for (const unit of units) {
    const floors = towers.get(unit.tower) ?? new Map<number, Unit[]>();
    floors.set(unit.floor, [...(floors.get(unit.floor) ?? []), unit]);
    towers.set(unit.tower, floors);
  }
  return [...towers.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([tower, floorMap]) => {
      const floors = [...floorMap.entries()]
        .sort(([a], [b]) => a - b)
        .map(([floor, floorUnits]) => ({
          floor,
          units: [...floorUnits].sort((a, b) => a.unit_number.localeCompare(b.unit_number, undefined, { numeric: true })),
          available: floorUnits.filter(unit => unit.status !== "booked").length,
        }));
      const available = floors.reduce((sum, floor) => sum + floor.available, 0);
      const total = floors.reduce((sum, floor) => sum + floor.units.length, 0);
      return { tower, floors, available, booked: total - available };
    });
}

export function CrmApp() {
  const { user, role, signOut } = useCrmAuth();
  const listEmployeesFn = useServerFn(listEmployees);
  const [units, setUnits] = useState<Unit[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tab, setTab] = useState<CrmTab>("units");
  const [unitHistory, setUnitHistory] = useState<BookingEvent[] | null>(null);
  const [historyError, setHistoryError] = useState("");
  const historyRequest = useRef<string | null>(null);
  const [tower, setTower] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Unit | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [view, setView] = useState<UnitView>("cards");

  const loadUnits = useCallback(async () => {
    const { data, error } = await supabase.from("crm_units").select("*").order("tower").order("floor").order("unit_number").limit(500);
    if (error) setMessage(error.message);
    else setUnits(data ?? []);
    setLoading(false);
  }, []);

  const loadEmployees = useCallback(async () => {
    if (role !== "admin") return;
    try { setEmployees(await listEmployeesFn()); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not load the team"); }
  }, [listEmployeesFn, role]);

  useEffect(() => { void loadUnits(); }, [loadUnits]);
  useEffect(() => { void loadEmployees(); }, [loadEmployees]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);
  useEffect(() => { if (window.localStorage.getItem(VIEW_STORAGE_KEY) === "chart") setView("chart"); }, []);
  useEffect(() => {
    if (!selected) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) setSelected(null); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selected, busy]);

  const filtered = useMemo(() => units.filter(unit =>
    (tower === "all" || unit.tower === tower) &&
    (status === "all" || unit.status === status) &&
    (!search.trim() || unit.unit_number.includes(search.trim()) || unit.customer_name?.toLowerCase().includes(search.trim().toLowerCase())),
  ), [units, tower, status, search]);
  const groups = useMemo(() => groupByTowerAndFloor(filtered), [filtered]);
  const booked = units.filter(unit => unit.status === "booked").length;
  const canBook = canManageBookings(role);

  function changeView(next: UnitView) {
    setView(next);
    window.localStorage.setItem(VIEW_STORAGE_KEY, next);
  }

  function unitCard(unit: Unit) {
    return <button key={unit.id} className={`crm-unit ${unit.status === "booked" ? "is-booked" : "is-available"}`} onClick={() => openUnit(unit)}>
      <strong>{unit.unit_number}</strong><small>{unit.status === "booked" ? <><Check size={14} /> Booked</> : "Available"}</small>{unit.customer_name && <em>{unit.customer_name}</em>}
    </button>;
  }

  function openUnit(unit: Unit) {
    setSelected(unit);
    setCustomerName(unit.customer_name ?? "");
    setCustomerPhone(unit.customer_phone ?? "");
    setMessage("");
    setUnitHistory(null);
    setHistoryError("");
    historyRequest.current = unit.id;
    void supabase.from("crm_booking_events").select("*").eq("unit_id", unit.id).order("created_at", { ascending: false }).limit(10)
      .then(({ data, error }) => {
        if (historyRequest.current !== unit.id) return;
        if (error) setHistoryError(HISTORY_UNAVAILABLE);
        else setUnitHistory(data ?? []);
      });
  }

  const bookedBy = useMemo(() => {
    if (!selected || selected.status !== "booked") return null;
    const event = unitHistory?.find(item => item.action === "booked");
    if (event) return actorName(event, user?.id);
    if (selected.booked_by && selected.booked_by === user?.id) return "You";
    return unitHistory ? "Not recorded" : null;
  }, [selected, unitHistory, user?.id]);

  async function saveBooking(event: FormEvent) {
    event.preventDefault();
    if (!selected || !user || !canBook) return;
    setBusy(true);
    const makeAvailable = selected.status === "booked";
    const { error } = await supabase.from("crm_units").update({
      status: makeAvailable ? "available" : "booked",
      customer_name: makeAvailable ? null : customerName.trim() || null,
      customer_phone: makeAvailable ? null : customerPhone.trim() || null,
      booked_by: makeAvailable ? null : user.id,
      booked_at: makeAvailable ? null : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", selected.id).eq("status", selected.status);
    if (error) setMessage(error.message);
    else {
      setSelected(null);
      setMessage(makeAvailable ? `${selected.unit_number} is now available.` : `${selected.unit_number} marked as booked.`);
      await loadUnits();
    }
    setBusy(false);
  }

  return <main className="crm-app">
    <header className="crm-header">
      <div className="crm-header-brand"><img src={IMG.skylineLogo} alt="Skyline" /><span><Building2 size={15} /> CENTRAL MAXIMA CRM</span></div>
      <nav aria-label="CRM sections">
        <button className={tab === "units" ? "is-active" : ""} onClick={() => setTab("units")}><LayoutGrid size={17} /> Units</button>
        <button className={tab === "activity" ? "is-active" : ""} onClick={() => setTab("activity")}><History size={17} /> Activity</button>
        {role === "admin" && <button className={tab === "team" ? "is-active" : ""} onClick={() => setTab("team")}><Users size={17} /> Team & AI</button>}
      </nav>
      <div className="crm-header-actions">
        <Link to="/presentation" title="Open presentation"><Presentation size={18} /><span>Presentation</span></Link>
        <button onClick={() => void signOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button>
      </div>
    </header>

    {tab === "units" ? <div className="crm-content">
      <section className="crm-welcome"><div><p className="crm-eyebrow">UNIT BOOKING WORKSPACE</p><h1>Welcome, <em>{role === "admin" ? "Admin" : "Team"}.</em></h1><p>Click an available unit to mark it as booked. That's it.</p></div><span className="crm-role-badge"><ShieldCheck size={16} /> {role ? roleLabels[role] : "Loading role…"}</span></section>
      <section className="crm-stats" aria-label="Inventory summary">
        <article><span>Total units</span><strong>{units.length}</strong><small>Working inventory</small></article>
        <article className="is-available"><span>Available</span><strong>{units.length - booked}</strong><small>Ready to book</small></article>
        <article className="is-booked"><span>Booked</span><strong>{booked}</strong><small>{units.length ? Math.round(booked / units.length * 100) : 0}% inventory booked</small></article>
      </section>
      <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2>Unit inventory</h2><p>{filtered.length} units shown</p></div><button className="crm-icon-button" onClick={() => { setLoading(true); void loadUnits(); }} title="Refresh units"><RefreshCw size={18} /></button></div>
        <div className="crm-filters">
          <div className="crm-segmented">{[["all", "Both towers"], ["Tower 1", "Tower 1"], ["Tower 2", "Tower 2"]].map(([value, label]) => <button key={value} className={tower === value ? "is-active" : ""} onClick={() => setTower(value ?? "all")}>{label}</button>)}</div>
          <div className="crm-segmented">{[["all", "All"], ["available", "Available"], ["booked", "Booked"]].map(([value, label]) => <button key={value} className={status === value ? "is-active" : ""} onClick={() => setStatus(value ?? "all")}>{label}</button>)}</div>
          <div className="crm-segmented" role="group" aria-label="Unit view">{([["cards", "Cards", LayoutGrid], ["chart", "Floor chart", Building]] as const).map(([value, label, Icon]) => <button key={value} className={view === value ? "is-active" : ""} aria-pressed={view === value} onClick={() => changeView(value)}><Icon size={14} /> {label}</button>)}</div>
          <label className="crm-search"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search unit or customer…" aria-label="Search units" /></label>
        </div>
        {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")}><X size={15} /></button></p>}
        {loading ? <div className="crm-loading"><LoaderCircle className="crm-spin" /> Loading units…</div> : view === "cards"
          ? <div className="crm-tower-groups">{groups.map(group => <section key={group.tower} className="crm-tower-group" aria-label={group.tower}>
              <header className="crm-tower-head"><h3>{group.tower}</h3><span><b className="is-available">{group.available} available</b> · <b className="is-booked">{group.booked} booked</b></span></header>
              {group.floors.map(floor => <div key={floor.floor} className="crm-floor-row">
                <div className="crm-floor-label"><strong>{floorLabel(floor.floor)}</strong><small>{floor.available} of {floor.units.length} available</small></div>
                <div className="crm-unit-grid">{floor.units.map(unitCard)}</div>
              </div>)}
            </section>)}</div>
          : <div className="crm-stack-grid">{groups.map(group => <section key={group.tower} className="crm-stack" aria-label={`${group.tower} floor chart`}>
              <header className="crm-tower-head"><h3>{group.tower}</h3><span><b className="is-available">{group.available} available</b> · <b className="is-booked">{group.booked} booked</b></span></header>
              <div className="crm-stack-rows">{[...group.floors].reverse().map(floor => <div key={floor.floor} className="crm-stack-row">
                <span className="crm-stack-floor" title={floorLabel(floor.floor)}>{floor.floor === 0 ? "G" : floor.floor}</span>
                <div className="crm-stack-cells">{floor.units.map(unit => <button key={unit.id} className={`crm-stack-cell ${unit.status === "booked" ? "is-booked" : "is-available"}`} onClick={() => openUnit(unit)} title={`${unit.tower} · ${unit.unit_number} · ${unit.status === "booked" ? `Booked${unit.customer_name ? ` (${unit.customer_name})` : ""}` : "Available"}`}>{unit.unit_number}</button>)}</div>
              </div>)}</div>
            </section>)}</div>}
        {!loading && !filtered.length && <div className="crm-empty">No units match this filter.</div>}
        <p className="crm-inventory-note">Working inventory is based on the supplied floor plan. Verify exact unit numbers before a live booking.</p>
      </section>
    </div> : tab === "activity" ? <ActivityPanel currentUserId={user?.id} /> : <TeamPanel employees={employees} currentUserId={user?.id ?? ""} onChanged={loadEmployees} />}

    {selected && <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}>
      <form className="crm-booking-modal" onSubmit={event => void saveBooking(event)}>
        <button type="button" className="crm-modal-close" onClick={() => setSelected(null)} aria-label="Close"><X /></button>
        <span className={`crm-modal-status ${selected.status}`}>{selected.status === "booked" ? "BOOKED UNIT" : "AVAILABLE UNIT"}</span>
        <h2>{selected.tower} · {selected.unit_number}</h2>
        <p>{selected.status === "booked" ? "View the booking details or make this unit available again." : "Customer details are optional. The unit shows as Booked as soon as you confirm."}</p>
        {selected.status === "available" && canBook && <div className="crm-booking-fields"><label><span className="crm-label-row">Customer name <small>optional</small></span><input value={customerName} onChange={event => setCustomerName(event.target.value)} maxLength={100} placeholder="Customer name" /></label><label><span className="crm-label-row">Phone <small>optional</small></span><input value={customerPhone} onChange={event => setCustomerPhone(event.target.value)} maxLength={20} placeholder="Phone number" /></label></div>}
        {selected.status === "booked" && <dl className="crm-booking-details"><div><dt>Customer</dt><dd>{selected.customer_name || "Not added"}</dd></div><div><dt>Phone</dt><dd>{selected.customer_phone || "Not added"}</dd></div><div><dt>Booked on</dt><dd>{selected.booked_at ? formatWhen(selected.booked_at) : "—"}</dd></div><div><dt>Booked by</dt><dd>{bookedBy ?? "…"}</dd></div></dl>}
        {unitHistory && unitHistory.length > 0 && <section className="crm-unit-history" aria-label="Unit history">
          <h3>History</h3>
          <ol>{unitHistory.map(event => <li key={event.id}><EventBadge action={event.action} /><span>{actorName(event, user?.id)}{event.customer_name ? ` · ${event.customer_name}` : ""}</span><time dateTime={event.created_at}>{formatWhen(event.created_at)}</time></li>)}</ol>
        </section>}
        {historyError && <p className="crm-history-note">{historyError}</p>}
        {canBook ? <button className={selected.status === "booked" ? "crm-secondary-button" : "crm-primary-button"} disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : selected.status === "booked" ? <RefreshCw size={18} /> : <CheckCircle2 size={18} />}{selected.status === "booked" ? "Mark as Available" : "Confirm Booking"}</button> : <p className="crm-viewer-note">The Viewer role is read-only. Ask an admin for booking access.</p>}
      </form>
    </div>}
  </main>;
}

function ActivityPanel({ currentUserId }: { currentUserId: string | undefined }) {
  const [events, setEvents] = useState<BookingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "booked" | "released">("all");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase.from("crm_booking_events").select("*").order("created_at", { ascending: false }).limit(200);
    if (loadError) setError(HISTORY_UNAVAILABLE);
    else { setError(""); setEvents(data ?? []); }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const shown = filter === "all" ? events : events.filter(event => event.action === filter);

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">BOOKING HISTORY</p><h1>Every change, <em>on record.</em></h1><p>Who booked or released which unit, and when. History cannot be edited.</p></div></section>
    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Recent activity</h2><p>{loading ? "Loading…" : `Latest ${shown.length} ${shown.length === 1 ? "change" : "changes"}`}</p></div><button className="crm-icon-button" onClick={() => void load()} title="Refresh activity"><RefreshCw size={18} /></button></div>
      <div className="crm-filters">
        <div className="crm-segmented">{([["all", "All"], ["booked", "Bookings"], ["released", "Made available"]] as const).map(([value, label]) => <button key={value} className={filter === value ? "is-active" : ""} onClick={() => setFilter(value)}>{label}</button>)}</div>
      </div>
      {loading ? <div className="crm-loading"><LoaderCircle className="crm-spin" /> Loading activity…</div>
        : error ? <div className="crm-empty">{error}</div>
        : !shown.length ? <div className="crm-empty">No bookings yet. Every booking and release will show up here.</div>
        : <div className="crm-activity-table">
            <div className="crm-activity-head"><span>When</span><span>Unit</span><span>Change</span><span>Customer</span><span>By</span></div>
            {shown.map(event => <div key={event.id} className="crm-activity-row">
              <time dateTime={event.created_at}>{formatWhen(event.created_at)}</time>
              <strong>{event.tower} · {event.unit_number}</strong>
              <span><EventBadge action={event.action} /></span>
              <span>{event.customer_name || "—"}{event.customer_phone ? <small>{event.customer_phone}</small> : null}</span>
              <span>{actorName(event, currentUserId)}</span>
            </div>)}
          </div>}
    </section>
  </div>;
}

function TeamPanel({ employees, currentUserId, onChanged }: { employees: Employee[]; currentUserId: string; onChanged: () => Promise<void> }) {
  const createEmployeeFn = useServerFn(createEmployee);
  const parseCommandFn = useServerFn(parseEmployeeCommand);
  const updateRoleFn = useServerFn(updateEmployeeRole);
  const resetPasswordFn = useServerFn(resetEmployeePassword);
  const deleteEmployeeFn = useServerFn(deleteEmployee);
  const [command, setCommand] = useState("");
  const [form, setForm] = useState<Credentials>({ username: "", password: "", role: "sales" });
  const [created, setCreated] = useState<Credentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function interpret() {
    setBusy(true); setMessage("");
    try {
      const result = await parseCommandFn({ data: { command } });
      setForm(result);
      setMessage("AI has filled in the details. Review them, then click Create employee.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "AI could not read the command"); }
    setBusy(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      await createEmployeeFn({ data: form });
      setCreated(form);
      setForm({ username: "", password: "", role: "sales" });
      setCommand("");
      setMessage("Employee created. Share the login details securely.");
      await onChanged();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not create employee"); }
    setBusy(false);
  }

  async function changeRole(userId: string, nextRole: CrmRole) {
    setBusy(true);
    try { await updateRoleFn({ data: { userId, role: nextRole } }); await onChanged(); setMessage("Role updated."); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not update role"); }
    setBusy(false);
  }

  async function resetPassword(employee: Employee) {
    const password = window.prompt(`New password for ${employee.username} (minimum 8 characters)`);
    if (!password) return;
    setBusy(true);
    try { await resetPasswordFn({ data: { userId: employee.id, password } }); setMessage(`Password reset for ${employee.username}.`); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not reset password"); }
    setBusy(false);
  }

  async function removeEmployee(employee: Employee) {
    if (!window.confirm(`Delete the login for ${employee.username}?`)) return;
    setBusy(true);
    try { await deleteEmployeeFn({ data: { userId: employee.id } }); await onChanged(); setMessage("Employee login deleted."); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Could not delete employee"); }
    setBusy(false);
  }

  return <div className="crm-content crm-team-page">
    <section className="crm-welcome"><div><p className="crm-eyebrow">ADMIN CONTROL</p><h1>Team access, <em>made simple.</em></h1><p>Tell the AI or fill in the form. The employee gets a user ID and password.</p></div><Link className="crm-projection-link" to="/skyline-projection">Open Projection</Link></section>
    <div className="crm-admin-grid">
      <section className="crm-ai-panel"><div className="crm-panel-heading"><span><Sparkles size={20} /></span><div><p className="crm-eyebrow">AI ADMIN ASSISTANT</p><h2>Just say it, and the account details are ready.</h2></div></div><textarea value={command} onChange={event => setCommand(event.target.value)} maxLength={400} placeholder={'e.g. "Create ravi with the sales role, password Ravi@2026"'} /><button className="crm-ai-button" disabled={busy || command.trim().length < 3} onClick={() => void interpret()}><Bot size={18} /> {busy ? "Reading…" : "Fill details with AI"}</button><small>AI only fills in the form. The account is created only after you confirm.</small></section>
      <form className="crm-create-panel" onSubmit={event => void submit(event)}><div className="crm-panel-heading"><span><UserPlus size={20} /></span><div><p className="crm-eyebrow">EMPLOYEE ACCOUNT</p><h2>Create login</h2></div></div><label>User ID<input value={form.username} onChange={event => setForm({ ...form, username: event.target.value.toLowerCase() })} pattern="[a-z0-9][a-z0-9._-]{2,31}" required placeholder="e.g. ravi.sales" /></label><label>Password<input value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} minLength={8} maxLength={72} required placeholder="Minimum 8 characters" /></label><label>Role<select value={form.role} onChange={event => setForm({ ...form, role: event.target.value as CrmRole })}>{CRM_ROLES.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}</select></label><button className="crm-primary-button" disabled={busy}><UserPlus size={18} /> Create employee</button></form>
    </div>
    {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}</p>}
    {created && <section className="crm-credentials"><div><KeyRound size={22} /><div><strong>Login ready: {created.username}</strong><span>Password: <code>{created.password}</code></span></div></div><button onClick={() => { void navigator.clipboard.writeText(`User ID: ${created.username}\nPassword: ${created.password}`); }}><Clipboard size={16} /> Copy details</button><button className="crm-icon-button" onClick={() => setCreated(null)} aria-label="Hide credentials"><X size={16} /></button></section>}
    <section className="crm-employees"><div className="crm-inventory-top"><div><h2>Employees</h2><p>{employees.length} login accounts</p></div></div><div className="crm-employee-table"><div className="crm-employee-head"><span>User ID</span><span>Role</span><span>Password</span></div>{employees.map(employee => <div className="crm-employee-row" key={employee.id}><strong>{employee.username}{employee.id === currentUserId && <small>You</small>}</strong><select value={employee.role} disabled={busy || employee.id === currentUserId} onChange={event => void changeRole(employee.id, event.target.value as CrmRole)}>{CRM_ROLES.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}</select><span className="crm-employee-actions"><button onClick={() => void resetPassword(employee)} disabled={busy}><KeyRound size={15} /> Reset</button>{employee.id !== currentUserId && <button onClick={() => void removeEmployee(employee)} disabled={busy} aria-label={`Delete ${employee.username}`}><X size={15} /></button>}</span></div>)}</div></section>
  </div>;
}
