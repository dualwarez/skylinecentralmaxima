import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Building, Building2, CalendarDays, Check, CheckCircle2, Clipboard, ConciergeBell, Gauge, Handshake, History, KeyRound, LayoutGrid, LoaderCircle, Lock, LogOut, PhoneCall, Presentation, RefreshCw, Ruler, Search, ShieldCheck, SlidersHorizontal, Sparkles, UserPlus, UserRound, Users, X, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IMG } from "@/deck/data";
import { useCrmAuth } from "./auth";
import { createEmployee, deleteEmployee, listEmployees, parseEmployeeCommand, resetEmployeePassword, updateEmployeeRole } from "./admin.functions";
import { CRM_ROLES, canManagePartners, canWorkLeads, roleLabels, type CrmRole } from "./utils";
import { CallQueue } from "./CallQueue";
import { Dashboard } from "./Dashboard";
import { LeadForm } from "./LeadForm";
import { LeadModal } from "./LeadModal";
import { LeadsPanel } from "./LeadsPanel";
import { MyDay } from "./MyDay";
import { PartnerPortal } from "./PartnerPortal";
import { PartnersPanel } from "./PartnersPanel";
import { ReceptionDesk } from "./ReceptionDesk";
import { useLeadData } from "./useLeadData";
import { EventBadge, UnitModal } from "./UnitModal";
import { UnitSetupPanel } from "./UnitSetup";
import {
  NO_TYPE, STATUS_LABELS, UNIT_TYPES,
  actorName, countStatuses, floorLabel, formatArea, formatWhen, groupByTowerAndFloor, isBlockExpired, unitStatus,
  type BookingEvent, type StatusCounts, type Unit, type UnitStatus,
} from "./units";
import "./crm.css";

type CrmTab = "dashboard" | "calls" | "reception" | "myday" | "leads" | "units" | "activity" | "partners" | "setup" | "team";
type LeadPanel = "call" | "visit";

const TAB_INFO: Record<CrmTab, { label: string; icon: LucideIcon }> = {
  dashboard: { label: "Dashboard", icon: Gauge },
  calls: { label: "Calls", icon: PhoneCall },
  reception: { label: "Reception", icon: ConciergeBell },
  myday: { label: "My day", icon: CalendarDays },
  leads: { label: "Clients", icon: UserRound },
  units: { label: "Units", icon: LayoutGrid },
  activity: { label: "Activity", icon: History },
  partners: { label: "Partners", icon: Handshake },
  setup: { label: "Unit setup", icon: SlidersHorizontal },
  team: { label: "Team", icon: Users },
};

/** What each designation sees, in order. The first tab is their home screen. */
function tabsForRole(role: CrmRole | null): CrmTab[] {
  switch (role) {
    case "admin": return ["dashboard", "calls", "reception", "leads", "partners", "units", "activity", "setup", "team"];
    case "site_head": case "manager": return ["dashboard", "leads", "calls", "reception", "partners", "units", "activity"];
    case "closing_manager": case "sales": return ["myday", "leads", "units", "activity"];
    case "sourcing_manager": return ["partners", "leads", "calls", "units"];
    case "tele_caller": return ["calls", "leads", "units"];
    case "receptionist": return ["reception", "leads", "units"];
    default: return ["units", "activity"];
  }
}
type Employee = { id: string; username: string; created_at: string; role: CrmRole };
type Credentials = { username: string; password: string; role: CrmRole };
type UnitView = "cards" | "chart";
type StatusFilter = "all" | UnitStatus;

const VIEW_STORAGE_KEY = "crm-unit-view";
const HISTORY_UNAVAILABLE = "Booking history is not set up yet.";
const TYPE_FILTERS = [...UNIT_TYPES, NO_TYPE] as const;

function CountLine({ counts }: { counts: StatusCounts }) {
  return <span><b className="is-available">{counts.available} available</b> · <b className="is-blocked">{counts.blocked} blocked</b> · <b className="is-booked">{counts.booked} sold</b></span>;
}

function unitTitle(unit: Unit) {
  const status = unitStatus(unit);
  const parts = [`${unit.tower} · ${unit.unit_number}`, unit.unit_type, formatArea(unit.carpet_area_sqft), STATUS_LABELS[status]];
  if (status !== "available" && unit.customer_name) parts.push(unit.customer_name);
  if (isBlockExpired(unit)) parts.push("block expired");
  return parts.filter(Boolean).join(" · ");
}

export function CrmApp() {
  const { user, role, signOut } = useCrmAuth();
  const listEmployeesFn = useServerFn(listEmployees);
  const [units, setUnits] = useState<Unit[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tab, setTab] = useState<CrmTab>("units");
  const tabs = useMemo(() => tabsForRole(role), [role]);
  const leadData = useLeadData(canWorkLeads(role));
  const [leadId, setLeadId] = useState<string | null>(null);
  const [leadPanel, setLeadPanel] = useState<LeadPanel>("call");
  const [addingLead, setAddingLead] = useState(false);
  const [tower, setTower] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [types, setTypes] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [view, setView] = useState<UnitView>("cards");

  const loadUnits = useCallback(async () => {
    const { data, error } = await supabase.from("crm_units").select("*").order("tower").order("floor").order("unit_number").limit(1000);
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
  // Open each designation's home screen once its role is known after login.
  const homeFor = useRef<CrmRole | null>(null);
  useEffect(() => {
    if (!role) return;
    if (homeFor.current !== role) { homeFor.current = role; setTab(tabs[0] ?? "units"); }
    else if (!tabs.includes(tab)) setTab(tabs[0] ?? "units");
  }, [role, tabs, tab]);
  useEffect(() => { if (window.localStorage.getItem(VIEW_STORAGE_KEY) === "chart") setView("chart"); }, []);

  const selected = units.find(unit => unit.id === selectedId) ?? null;
  const selectedLead = leadData.leads.find(lead => lead.id === leadId) ?? null;
  const openLead = useCallback((id: string, panel: LeadPanel = "call") => {
    setAddingLead(false);
    if (!leadData.leads.some(lead => lead.id === id)) { setMessage("This client is on another team member's list. Ask the Site Head to reassign it if needed."); return; }
    setLeadPanel(panel);
    setLeadId(id);
  }, [leadData.leads]);
  const closeLead = useCallback(() => setLeadId(null), []);
  const afterLeadChange = useCallback(async (text: string) => { setMessage(text); await leadData.reload(); }, [leadData]);
  const openUnitById = useCallback((id: string) => { setMessage(""); setSelectedId(id); }, []);
  const totals = useMemo(() => countStatuses(units), [units]);
  const leadNames = useMemo(() => new Map(leadData.leads.map(lead => [lead.id, lead.name])), [leadData.leads]);
  const availableByType = useMemo(() => {
    const counts = new Map<string, number>();
    for (const unit of units) if (unitStatus(unit) === "available") counts.set(unit.unit_type ?? NO_TYPE, (counts.get(unit.unit_type ?? NO_TYPE) ?? 0) + 1);
    return counts;
  }, [units]);
  const hasTypes = units.some(unit => unit.unit_type);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return units.filter(unit =>
      (tower === "all" || unit.tower === tower) &&
      (status === "all" || unitStatus(unit) === status) &&
      (!types.length || types.includes(unit.unit_type ?? NO_TYPE)) &&
      (!query || unit.unit_number.includes(query) || unit.customer_name?.toLowerCase().includes(query) || unit.customer_phone?.replace(/\D/g, "").includes(query.replace(/\D/g, "") || "\u0000")),
    );
  }, [units, tower, status, types, search]);
  const groups = useMemo(() => groupByTowerAndFloor(filtered), [filtered]);

  function changeView(next: UnitView) {
    setView(next);
    window.localStorage.setItem(VIEW_STORAGE_KEY, next);
  }

  function toggleType(type: string) {
    setTypes(current => current.includes(type) ? current.filter(item => item !== type) : [...current, type]);
  }

  function openUnit(unit: Unit) {
    setMessage("");
    setSelectedId(unit.id);
  }

  const afterUnitChange = useCallback(async (text: string) => {
    setSelectedId(null);
    setMessage(text);
    await loadUnits();
  }, [loadUnits]);
  const closeUnit = useCallback(() => setSelectedId(null), []);

  function unitCard(unit: Unit) {
    const unitState = unitStatus(unit);
    const expired = isBlockExpired(unit);
    return <button key={unit.id} className={`crm-unit is-${unitState}${expired ? " is-expired" : ""}`} onClick={() => openUnit(unit)} title={unitTitle(unit)}>
      <span className="crm-unit-top"><strong>{unit.unit_number}</strong>{unit.unit_type && <i>{unit.unit_type}</i>}</span>
      {unit.carpet_area_sqft != null && <span className="crm-unit-area"><Ruler size={11} /> {formatArea(unit.carpet_area_sqft)}</span>}
      <small>{unitState === "booked" ? <><Check size={13} /> Sold</> : unitState === "blocked" ? <><Lock size={12} /> {expired ? "Block expired" : "Blocked"}</> : "Available"}</small>
      {unitState !== "available" && unit.customer_name && <em>{unit.customer_name}</em>}
    </button>;
  }

  if (role === "channel_partner") return <PartnerPortal onSignOut={signOut} />;

  return <main className="crm-app">
    <header className="crm-header">
      <div className="crm-header-brand"><img src={IMG.skylineLogo} alt="Skyline" /><span><Building2 size={15} /> CENTRAL MAXIMA CRM</span></div>
      <nav aria-label="CRM sections">
        {tabs.map(item => { const { label: text, icon: Icon } = TAB_INFO[item]; return <button key={item} className={tab === item ? "is-active" : ""} onClick={() => setTab(item)} title={text}><Icon size={17} /> <span>{text}</span></button>; })}
      </nav>
      <div className="crm-header-actions">
        <Link to="/presentation" title="Open presentation"><Presentation size={18} /><span>Presentation</span></Link>
        <button onClick={() => void signOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button>
      </div>
    </header>

    {tab === "units" ? <div className="crm-content">
      <section className="crm-welcome"><div><p className="crm-eyebrow">UNIT BOOKING WORKSPACE</p><h1>Welcome, <em>{role === "admin" ? "Admin" : "Team"}.</em></h1><p>Tick the client's requirement, click a unit to show its layout, then block or sell it.</p></div><span className="crm-role-badge"><ShieldCheck size={16} /> {role ? roleLabels[role] : "Loading role…"}</span></section>
      <section className="crm-stats crm-stats-4" aria-label="Inventory summary">
        <article><span>Total units</span><strong>{units.length}</strong><small>Working inventory</small></article>
        <article className="is-available"><span>Available</span><strong>{totals.available}</strong><small>{hasTypes ? UNIT_TYPES.map(type => `${type}: ${availableByType.get(type) ?? 0}`).join(" · ") : "Ready to sell"}</small></article>
        <article className="is-blocked"><span>Blocked</span><strong>{totals.blocked}</strong><small>Reserved for clients</small></article>
        <article className="is-booked"><span>Sold</span><strong>{totals.booked}</strong><small>{units.length ? Math.round(totals.booked / units.length * 100) : 0}% of inventory</small></article>
      </section>
      <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2>Unit inventory</h2><p>{filtered.length} units shown</p></div><button className="crm-icon-button" onClick={() => { setLoading(true); void loadUnits(); }} title="Refresh units"><RefreshCw size={18} /></button></div>
        <div className="crm-requirement" role="group" aria-label="Client requirement">
          <span>Client wants</span>
          {TYPE_FILTERS.filter(type => type !== NO_TYPE || !hasTypes || units.some(unit => !unit.unit_type)).map(type => <label key={type} className={`crm-check${types.includes(type) ? " is-checked" : ""}`}>
            <input type="checkbox" checked={types.includes(type)} onChange={() => toggleType(type)} />{type === NO_TYPE ? "Type not set" : type}
          </label>)}
          {types.length > 0 && <button className="crm-link-button" onClick={() => setTypes([])}>Clear</button>}
        </div>
        <div className="crm-filters">
          <div className="crm-segmented">{[["all", "Both towers"], ["Tower 1", "Tower 1"], ["Tower 2", "Tower 2"]].map(([value, label]) => <button key={value} className={tower === value ? "is-active" : ""} onClick={() => setTower(value ?? "all")}>{label}</button>)}</div>
          <div className="crm-segmented">{([["all", "All"], ["available", "Available"], ["blocked", "Blocked"], ["booked", "Sold"]] as const).map(([value, label]) => <button key={value} className={status === value ? "is-active" : ""} onClick={() => setStatus(value)}>{label}</button>)}</div>
          <div className="crm-segmented" role="group" aria-label="Unit view">{([["cards", "Cards", LayoutGrid], ["chart", "Floor chart", Building]] as const).map(([value, label, Icon]) => <button key={value} className={view === value ? "is-active" : ""} aria-pressed={view === value} onClick={() => changeView(value)}><Icon size={14} /> {label}</button>)}</div>
          <label className="crm-search"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search unit, client or phone…" aria-label="Search units" /></label>
        </div>
        <div className="crm-legend" aria-hidden="true"><span className="is-available">Available</span><span className="is-blocked">Blocked</span><span className="is-booked">Sold</span></div>
        {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")}><X size={15} /></button></p>}
        {loading ? <div className="crm-loading"><LoaderCircle className="crm-spin" /> Loading units…</div> : view === "cards"
          ? <div className="crm-tower-groups">{groups.map(group => <section key={group.tower} className="crm-tower-group" aria-label={group.tower}>
              <header className="crm-tower-head"><h3>{group.tower}</h3><CountLine counts={group.counts} /></header>
              {group.floors.map(floor => <div key={floor.floor} className="crm-floor-row">
                <div className="crm-floor-label"><strong>{floorLabel(floor.floor)}</strong><small>{floor.counts.available} of {floor.units.length} available</small></div>
                <div className="crm-unit-grid">{floor.units.map(unitCard)}</div>
              </div>)}
            </section>)}</div>
          : <div className="crm-stack-grid">{groups.map(group => <section key={group.tower} className="crm-stack" aria-label={`${group.tower} floor chart`}>
              <header className="crm-tower-head"><h3>{group.tower}</h3><CountLine counts={group.counts} /></header>
              <div className="crm-stack-rows">{[...group.floors].reverse().map(floor => <div key={floor.floor} className="crm-stack-row">
                <span className="crm-stack-floor" title={floorLabel(floor.floor)}>{floor.floor === 0 ? "G" : floor.floor}</span>
                <div className="crm-stack-cells">{floor.units.map(unit => <button key={unit.id} className={`crm-stack-cell is-${unitStatus(unit)}${isBlockExpired(unit) ? " is-expired" : ""}`} onClick={() => openUnit(unit)} title={unitTitle(unit)}>{unit.unit_number}</button>)}</div>
              </div>)}</div>
            </section>)}</div>}
        {!loading && !filtered.length && <div className="crm-empty">No units match this filter.</div>}
        <p className="crm-inventory-note">Working inventory is based on the supplied floor plan. Verify exact unit numbers before a live booking.</p>
      </section>
    </div>
      : tab === "dashboard" ? <Dashboard data={leadData} units={units} onOpen={openLead} onOpenUnit={openUnitById} />
      : tab === "calls" ? <CallQueue data={leadData} role={role} userId={user?.id} onOpen={openLead} onAdd={() => setAddingLead(true)} />
      : tab === "reception" ? <ReceptionDesk data={leadData} role={role} userId={user?.id} onOpen={openLead} onMessage={setMessage} />
      : tab === "myday" ? <MyDay data={leadData} units={units} userId={user?.id} onOpen={openLead} onOpenUnit={openUnitById} onMessage={setMessage} />
      : tab === "leads" ? <LeadsPanel data={leadData} role={role} userId={user?.id} onOpen={openLead} onAdd={() => setAddingLead(true)} />
      : tab === "activity" ? <ActivityPanel currentUserId={user?.id} />
      : tab === "partners" && canManagePartners(role) ? <PartnersPanel role={role} userId={user?.id} staff={leadData.staff} leadNames={leadNames} onMessage={setMessage} />
      : tab === "setup" && role === "admin" ? <UnitSetupPanel units={units} onSaved={loadUnits} />
      : tab === "team" && role === "admin" ? <TeamPanel employees={employees} currentUserId={user?.id ?? ""} onChanged={loadEmployees} />
      : null}

    {tab !== "units" && message && <p className="crm-toast crm-floating-toast" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")} aria-label="Dismiss"><X size={15} /></button></p>}

    {addingLead && user && <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setAddingLead(false); }}>
      <div className="crm-booking-modal crm-lead-modal" role="dialog" aria-modal="true" aria-label="Add lead">
        <LeadForm role={role} userId={user.id} staff={leadData.staff} defaultSource={tab === "calls" ? "tele_calling" : undefined} onCancel={() => setAddingLead(false)} onOpenExisting={id => openLead(id)}
          onCreated={async lead => { setAddingLead(false); await leadData.reload(); setMessage(`${lead.name} added.`); setLeadPanel("call"); setLeadId(lead.id); }} />
      </div>
    </div>}

    {selectedLead && <LeadModal key={selectedLead.id} lead={selectedLead} visits={leadData.visits} staff={leadData.staff} role={role} userId={user?.id} initialPanel={leadPanel} onClose={closeLead} onChanged={afterLeadChange} />}

    {selected && <UnitModal key={selected.id} unit={selected} role={role} userId={user?.id} onClose={closeUnit} onChanged={afterUnitChange} />}
  </main>;
}

function ActivityPanel({ currentUserId }: { currentUserId: string | undefined }) {
  const [events, setEvents] = useState<BookingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "booked" | "blocked" | "unblocked" | "released">("all");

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
    <section className="crm-welcome"><div><p className="crm-eyebrow">BOOKING HISTORY</p><h1>Every change, <em>on record.</em></h1><p>Who blocked, sold or released which unit, and when. History cannot be edited.</p></div></section>
    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Recent activity</h2><p>{loading ? "Loading…" : `Latest ${shown.length} ${shown.length === 1 ? "change" : "changes"}`}</p></div><button className="crm-icon-button" onClick={() => void load()} title="Refresh activity"><RefreshCw size={18} /></button></div>
      <div className="crm-filters">
        <div className="crm-segmented">{([["all", "All"], ["booked", "Sold"], ["blocked", "Blocked"], ["unblocked", "Unblocked"], ["released", "Sale undone"]] as const).map(([value, label]) => <button key={value} className={filter === value ? "is-active" : ""} onClick={() => setFilter(value)}>{label}</button>)}</div>
      </div>
      {loading ? <div className="crm-loading"><LoaderCircle className="crm-spin" /> Loading activity…</div>
        : error ? <div className="crm-empty">{error}</div>
        : !shown.length ? <div className="crm-empty">Nothing here yet. Every block, sale and release will show up here.</div>
        : <div className="crm-activity-table">
            <div className="crm-activity-head"><span>When</span><span>Unit</span><span>Change</span><span>Client</span><span>By</span></div>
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
