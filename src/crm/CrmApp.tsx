import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Building, Building2, CalendarDays, Check, CheckCircle2, CircleHelp, ConciergeBell, Ellipsis, Eye, Gauge, Handshake, HardHat, History, LayoutGrid, LoaderCircle, Lock, LogOut, PhoneCall, PhoneIncoming, Presentation, RefreshCw, Ruler, Search, ShieldCheck, SlidersHorizontal, UserRound, Users, X, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IMG } from "@/deck/data";
import { useCrmAuth } from "./auth";
import { listEmployees } from "./admin.functions";
import { callsOf } from "./leads";
import { canManagePartners, canWorkLeads, errorText, hidesPhones, isManagerRole, roleLabels, roleShortLabels, type CrmRole } from "./utils";
import { AlertBell, HotBanner, usePartnerAlerts } from "./AlertBell";
import { CallDesk } from "./CallDesk";
import { CallQueue } from "./CallQueue";
import { Dashboard } from "./Dashboard";
import { DeveloperDashboard } from "./DeveloperDashboard";
import { useFollowUpAlerts } from "./followUpAlerts";
import { LeadForm } from "./LeadForm";
import { LeadModal } from "./LeadModal";
import { LeadsPanel } from "./LeadsPanel";
import { MyDay } from "./MyDay";
import { PartnerPortal } from "./PartnerPortal";
import { PartnersPanel } from "./PartnersPanel";
import { ProjectHelp } from "./ProjectHelp";
import { PersonSheet, TeamOverview, useTeamDetails } from "./TeamOverview";
import { ReceptionDesk } from "./ReceptionDesk";
import { SkylineStrip } from "./SkylineStrip";
import { SourcingHome } from "./SourcingHome";
import { TeamPanel, type Employee } from "./TeamPanel";
import { useLeadData } from "./useLeadData";
import { EventBadge, UnitModal } from "./UnitModal";
import { UnitSetupPanel } from "./UnitSetup";
import {
  NO_TYPE, STATUS_LABELS, UNIT_TYPES,
  actorName, countStatuses, floorLabel, formatArea, formatWhen, groupByTowerAndFloor, isBlockExpired, unitStatus,
  type BookingEvent, type StatusCounts, type Unit, type UnitStatus,
} from "./units";
import "./crm.css";
import "./skin.css";

type CrmTab = "dashboard" | "calls" | "reception" | "myday" | "leads" | "units" | "activity" | "partners" | "sourcing" | "developer" | "setup" | "team" | "help";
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
  sourcing: { label: "Dashboard", icon: Gauge },
  developer: { label: "Developer view", icon: HardHat },
  setup: { label: "Unit setup", icon: SlidersHorizontal },
  team: { label: "Team", icon: Users },
  help: { label: "Project help", icon: CircleHelp },
};

/** What each designation sees, in order. The first tab is their home screen. */
function tabsForRole(role: CrmRole | null): CrmTab[] {
  switch (role) {
    case "admin": return ["dashboard", "calls", "reception", "leads", "partners", "units", "activity", "setup", "team", "help"];
    case "site_head": case "manager": return ["dashboard", "team", "leads", "calls", "reception", "partners", "units", "activity", "help"];
    case "closing_manager": case "sales": return ["myday", "leads", "units", "activity"];
    case "sourcing_manager": return ["sourcing", "calls", "partners", "leads", "units"];
    case "tele_caller": return ["calls", "help", "leads"];
    case "receptionist": return ["reception", "leads", "units"];
    case "developer": return ["developer"];
    default: return ["units", "activity"];
  }
}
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
  const { user, role: ownRole, name, signOut } = useCrmAuth();
  // Admins can look at another designation's screens. Their own access does not change.
  const [preview, setPreview] = useState<CrmRole | null>(null);
  const role = ownRole === "admin" && preview ? preview : ownRole;
  const listEmployeesFn = useServerFn(listEmployees);
  const [units, setUnits] = useState<Unit[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [employeesError, setEmployeesError] = useState("");
  const [tab, setTab] = useState<CrmTab>("units");
  const tabs = useMemo(() => tabsForRole(role), [role]);
  const leadData = useLeadData(canWorkLeads(role), user?.id);
  const covered = hidesPhones(role);
  const myCalls = useMemo(() => callsOf(leadData.leads, user?.id, role), [leadData.leads, user?.id, role]);
  const followUps = useFollowUpAlerts(myCalls, covered && !leadData.loading);
  const closes = role === "closing_manager" || role === "sales";
  const team = useTeamDetails(isManagerRole(role));
  const [personId, setPersonId] = useState<string | null>(null);
  const person = team.members.find(member => member.id === personId) ?? null;
  const partnerAlerts = usePartnerAlerts(role === "sourcing_manager" || closes);
  const [moreOpen, setMoreOpen] = useState(false);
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
    // Tele Callers only call: stock is not loaded for them.
    if (!role || role === "tele_caller") { setUnits([]); setLoading(false); return; }
    const { data, error } = await supabase.rpc("crm_visible_units").order("tower").order("floor").order("unit_number").limit(1000);
    if (error) setMessage(error.message);
    else setUnits(data ?? []);
    setLoading(false);
  }, [role]);

  const loadEmployees = useCallback(async () => {
    if (ownRole !== "admin") return;
    try { setEmployees(await listEmployeesFn()); setEmployeesError(""); }
    catch (cause) { setEmployeesError(errorText(cause, "Could not load the team")); }
    setEmployeesLoading(false);
  }, [listEmployeesFn, ownRole]);
  const loadStaffToo = leadData.reload;
  const afterTeamChange = useCallback(async () => { await Promise.all([loadEmployees(), loadStaffToo()]); }, [loadEmployees, loadStaffToo]);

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
  // A client nobody has taken yet is only on the Closing Manager's home screen.
  const openAlert = (id: string) => { if (closes && !leadData.leads.some(lead => lead.id === id)) setTab("myday"); else openLead(id); };
  const closeLead = useCallback(() => setLeadId(null), []);
  const afterLeadChange = useCallback(async (text: string) => { if (text) setMessage(text); await leadData.reload(); }, [leadData]);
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

  if (ownRole === "developer") return <DeveloperDashboard name={name} onSignOut={signOut} />;
  if (role === "channel_partner") return <PartnerPortal onSignOut={signOut} />;

  return <main className="crm-app">
    <header className="crm-header">
      <div className="crm-header-brand"><img src={IMG.skylineLogo} alt="Skyline" /><span><Building2 size={15} /> CENTRAL MAXIMA CRM</span></div>
      <nav aria-label="CRM sections">
        {tabs.map((item, index) => { const { label: text, icon: Icon } = TAB_INFO[item]; return <button key={item} className={`${tab === item ? "is-active" : ""}${tabs.length > 5 && index > 3 ? " is-extra" : ""}${moreOpen ? " is-open" : ""}`} onClick={() => { setTab(item); setMoreOpen(false); }} title={text}><Icon size={17} /> <span>{text}</span>{item === "calls" && covered && followUps.due.length > 0 && <b className="nav-count">{followUps.due.length}</b>}</button>; })}
        {tabs.length > 5 && <button className={`nav-more${tabs.indexOf(tab) > 3 ? " is-active" : ""}`} onClick={() => setMoreOpen(open => !open)} aria-expanded={moreOpen}><Ellipsis size={17} /> <span>More</span></button>}
      </nav>
      <div className="crm-header-actions">
        {(role === "sourcing_manager" || closes) && <AlertBell state={partnerAlerts} onOpen={openAlert} />}
        {name && ownRole && tabs.length < 8 && <span className="crm-me" title={roleLabels[ownRole]}><b>{name}</b><small>{roleShortLabels[ownRole]}</small></span>}
        {role !== "tele_caller" && <Link to="/presentation" title="Open presentation"><Presentation size={18} /><span>Presentation</span></Link>}
        <button onClick={() => void signOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button>
      </div>
    </header>
    {preview && ownRole === "admin" && <div className="crm-preview-bar" role="status"><Eye size={16} /><span>Previewing the <b>{roleShortLabels[preview]}</b> screens. You are still admin: you see all data, and anything you save is real.</span><button className="crm-secondary-button" onClick={() => { homeFor.current = "admin"; setPreview(null); setTab("team"); }}>Exit preview</button></div>}

    {followUps.ringing && <div className="ring-bar" role="alert"><PhoneIncoming size={20} /><span><b>{followUps.ringing.name}</b> is waiting for your call. The follow-up time is now.</span>
      <button onClick={() => { setTab("calls"); followUps.dismiss(); }}>Go to calls</button><button className="ring-close" onClick={followUps.dismiss} aria-label="Dismiss"><X size={16} /></button></div>}
    {(tab === "sourcing" || (tab === "myday" && closes)) && partnerAlerts.unread.length > 0 && <div className="crm-content hot-wrap"><HotBanner state={partnerAlerts} onOpen={openAlert} /></div>}
    {(tab === "units" || tab === "dashboard") && <SkylineStrip units={units} />}

    {tab === "units" ? <div className="crm-content">
      <section className="crm-welcome"><div><p className="crm-eyebrow">UNIT BOOKING WORKSPACE</p><h1>Welcome, <em>{name || "Team"}.</em></h1><p>Tick the client's requirement, click a unit to show its layout, then block or sell it.</p></div><span className="crm-role-badge"><ShieldCheck size={16} /> {role ? roleLabels[role] : "Loading role…"}</span></section>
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
      : tab === "dashboard" ? <Dashboard title={role === "admin" ? "ADMIN DASHBOARD" : "SITE HEAD DASHBOARD"} data={leadData} units={units} onOpen={openLead} onOpenUnit={openUnitById} onPerson={setPersonId} />
      : tab === "calls" && covered ? <CallDesk data={leadData} role={role} userId={user?.id} alerts={followUps} onOpen={openLead} onAdd={() => setAddingLead(true)} onMessage={setMessage} />
      : tab === "calls" ? <CallQueue data={leadData} role={role} userId={user?.id} onOpen={openLead} onAdd={() => setAddingLead(true)} />
      : tab === "reception" ? <ReceptionDesk data={leadData} role={role} userId={user?.id} onOpen={openLead} onMessage={setMessage} />
      : tab === "myday" ? <MyDay data={leadData} units={units} userId={user?.id} onOpen={openLead} onOpenUnit={openUnitById} onMessage={setMessage} />
      : tab === "leads" ? <LeadsPanel data={leadData} role={role} userId={user?.id} onOpen={openLead} onAdd={() => setAddingLead(true)} />
      : tab === "activity" ? <ActivityPanel currentUserId={user?.id} />
      : tab === "partners" && canManagePartners(role) ? <PartnersPanel role={role} userId={user?.id} staff={leadData.staff} leadNames={leadNames} onMessage={setMessage} />
      : tab === "sourcing" ? <SourcingHome data={leadData} userId={user?.id} showAll={isManagerRole(ownRole)} onOpen={openLead} onPartners={() => setTab("partners")} />
      : tab === "developer" ? <DeveloperDashboard />
      : tab === "help" ? <ProjectHelp role={role} />
      : tab === "setup" && role === "admin" ? <UnitSetupPanel units={units} onSaved={loadUnits} />
      : tab === "team" && role !== "admin" && isManagerRole(role) ? <TeamOverview data={leadData} units={units} team={team} onPerson={setPersonId} />
      : tab === "team" && role === "admin" ? <TeamPanel employees={employees} loading={employeesLoading} error={employeesError} currentUserId={user?.id ?? ""} onChanged={afterTeamChange} onPreview={setPreview} />
      : null}

    {tab !== "units" && message && <p className="crm-toast crm-floating-toast" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")} aria-label="Dismiss"><X size={15} /></button></p>}

    {addingLead && user && <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setAddingLead(false); }}>
      <div className="crm-booking-modal crm-lead-modal" role="dialog" aria-modal="true" aria-label="Add lead">
        <LeadForm role={role} userId={user.id} staff={leadData.staff} defaultSource={tab === "calls" ? "tele_calling" : undefined} onCancel={() => setAddingLead(false)} onOpenExisting={id => openLead(id)}
          onCreated={async lead => { setAddingLead(false); await leadData.reload(); setMessage(`${lead.name} added.`); setLeadPanel("call"); setLeadId(lead.id); }} />
      </div>
    </div>}

    {person && <PersonSheet key={person.id} member={person} data={leadData} units={units} onOpen={id => { setPersonId(null); openLead(id); }} onClose={() => setPersonId(null)} />}

    {selectedLead && <LeadModal key={selectedLead.id} lead={selectedLead} visits={leadData.visits} staff={leadData.staff} role={role} userId={user?.id} initialPanel={leadPanel} activeCall={leadData.activeCall} onClose={closeLead} onChanged={afterLeadChange} />}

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
    const { data, error: loadError } = await supabase.rpc("crm_visible_booking_events").order("created_at", { ascending: false }).limit(200);
    if (loadError) setError(HISTORY_UNAVAILABLE);
    else { setError(""); setEvents(data ?? []); }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const shown = filter === "all" ? events : events.filter(event => event.action === filter);

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">BOOKING HISTORY</p><h1>Booking history</h1><p>Who blocked, sold or released which unit, and when. History cannot be edited.</p></div></section>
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
