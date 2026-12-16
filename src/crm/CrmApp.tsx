import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Building2, Check, CheckCircle2, Clipboard, KeyRound, LayoutGrid, LoaderCircle, LogOut, Presentation, RefreshCw, Search, ShieldCheck, Sparkles, UserPlus, Users, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { IMG } from "@/deck/data";
import { useCrmAuth } from "./auth";
import { createEmployee, deleteEmployee, listEmployees, parseEmployeeCommand, resetEmployeePassword, updateEmployeeRole } from "./admin.functions";
import { CRM_ROLES, canManageBookings, roleLabels, type CrmRole } from "./utils";
import "./crm.css";

type Unit = Tables<"crm_units">;
type Employee = { id: string; username: string; created_at: string; role: CrmRole };
type Credentials = { username: string; password: string; role: CrmRole };

export function CrmApp() {
  const { user, role, signOut } = useCrmAuth();
  const listEmployeesFn = useServerFn(listEmployees);
  const [units, setUnits] = useState<Unit[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [tab, setTab] = useState<"units" | "team">("units");
  const [tower, setTower] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Unit | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadUnits = useCallback(async () => {
    const { data, error } = await supabase.from("crm_units").select("*").order("tower").order("floor").order("unit_number").limit(500);
    if (error) setMessage(error.message);
    else setUnits(data ?? []);
    setLoading(false);
  }, []);

  const loadEmployees = useCallback(async () => {
    if (role !== "admin") return;
    try { setEmployees(await listEmployeesFn()); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Team load nahi hui"); }
  }, [listEmployeesFn, role]);

  useEffect(() => { void loadUnits(); }, [loadUnits]);
  useEffect(() => { void loadEmployees(); }, [loadEmployees]);

  const filtered = useMemo(() => units.filter(unit =>
    (tower === "all" || unit.tower === tower) &&
    (status === "all" || unit.status === status) &&
    (!search.trim() || unit.unit_number.includes(search.trim()) || unit.customer_name?.toLowerCase().includes(search.trim().toLowerCase())),
  ), [units, tower, status, search]);
  const booked = units.filter(unit => unit.status === "booked").length;
  const canBook = canManageBookings(role);

  function openUnit(unit: Unit) {
    setSelected(unit);
    setCustomerName(unit.customer_name ?? "");
    setCustomerPhone(unit.customer_phone ?? "");
    setMessage("");
  }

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
      setMessage(makeAvailable ? `${selected.unit_number} ab Available hai.` : `${selected.unit_number} Booked mark ho gaya.`);
      await loadUnits();
    }
    setBusy(false);
  }

  return <main className="crm-app">
    <header className="crm-header">
      <div className="crm-header-brand"><img src={IMG.skylineLogo} alt="Skyline" /><span><Building2 size={15} /> CENTRAL MAXIMA CRM</span></div>
      <nav aria-label="CRM sections">
        <button className={tab === "units" ? "is-active" : ""} onClick={() => setTab("units")}><LayoutGrid size={17} /> Units</button>
        {role === "admin" && <button className={tab === "team" ? "is-active" : ""} onClick={() => setTab("team")}><Users size={17} /> Team & AI</button>}
      </nav>
      <div className="crm-header-actions">
        <Link to="/presentation" title="Open presentation"><Presentation size={18} /><span>Presentation</span></Link>
        <button onClick={() => void signOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button>
      </div>
    </header>

    {tab === "units" ? <div className="crm-content">
      <section className="crm-welcome"><div><p className="crm-eyebrow">UNIT BOOKING WORKSPACE</p><h1>Welcome, <em>{role === "admin" ? "Admin" : "Team"}.</em></h1><p>Available unit par click karke booking mark karein. Bas itna hi.</p></div><span className="crm-role-badge"><ShieldCheck size={16} /> {role ? roleLabels[role] : "Loading role…"}</span></section>
      <section className="crm-stats" aria-label="Inventory summary">
        <article><span>Total units</span><strong>{units.length}</strong><small>Working inventory</small></article>
        <article className="is-available"><span>Available</span><strong>{units.length - booked}</strong><small>Booking ke liye ready</small></article>
        <article className="is-booked"><span>Booked</span><strong>{booked}</strong><small>{units.length ? Math.round(booked / units.length * 100) : 0}% inventory booked</small></article>
      </section>
      <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2>Unit inventory</h2><p>{filtered.length} units dikh rahe hain</p></div><button className="crm-icon-button" onClick={() => { setLoading(true); void loadUnits(); }} title="Refresh units"><RefreshCw size={18} /></button></div>
        <div className="crm-filters">
          <div className="crm-segmented">{[["all", "Both towers"], ["Tower 1", "Tower 1"], ["Tower 2", "Tower 2"]].map(([value, label]) => <button key={value} className={tower === value ? "is-active" : ""} onClick={() => setTower(value ?? "all")}>{label}</button>)}</div>
          <div className="crm-segmented">{[["all", "All"], ["available", "Available"], ["booked", "Booked"]].map(([value, label]) => <button key={value} className={status === value ? "is-active" : ""} onClick={() => setStatus(value ?? "all")}>{label}</button>)}</div>
          <label className="crm-search"><Search size={17} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Unit ya customer search…" aria-label="Search units" /></label>
        </div>
        {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")}><X size={15} /></button></p>}
        {loading ? <div className="crm-loading"><LoaderCircle className="crm-spin" /> Units load ho rahe hain…</div> : <div className="crm-unit-grid">{filtered.map(unit => <button key={unit.id} className={`crm-unit ${unit.status === "booked" ? "is-booked" : "is-available"}`} onClick={() => openUnit(unit)}>
          <span>{unit.tower}</span><strong>{unit.unit_number}</strong><small>{unit.status === "booked" ? <><Check size={14} /> Booked</> : "Available"}</small>{unit.customer_name && <em>{unit.customer_name}</em>}
        </button>)}</div>}
        {!loading && !filtered.length && <div className="crm-empty">Is filter mein koi unit nahi mila.</div>}
        <p className="crm-inventory-note">Working inventory supplied floor plan se hai. Live booking se pehle exact unit numbers verify karein.</p>
      </section>
    </div> : <TeamPanel employees={employees} currentUserId={user?.id ?? ""} onChanged={loadEmployees} />}

    {selected && <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSelected(null); }}>
      <form className="crm-booking-modal" onSubmit={event => void saveBooking(event)}>
        <button type="button" className="crm-modal-close" onClick={() => setSelected(null)} aria-label="Close"><X /></button>
        <span className={`crm-modal-status ${selected.status}`}>{selected.status === "booked" ? "BOOKED UNIT" : "AVAILABLE UNIT"}</span>
        <h2>{selected.tower} · {selected.unit_number}</h2>
        <p>{selected.status === "booked" ? "Booking details dekhein ya unit ko dobara available karein." : "Customer details optional hain. Confirm karte hi unit Booked dikhega."}</p>
        {selected.status === "available" && canBook && <div className="crm-booking-fields"><label>Customer name <span>optional</span><input value={customerName} onChange={event => setCustomerName(event.target.value)} maxLength={100} placeholder="Customer ka naam" /></label><label>Phone <span>optional</span><input value={customerPhone} onChange={event => setCustomerPhone(event.target.value)} maxLength={20} placeholder="Phone number" /></label></div>}
        {selected.status === "booked" && <dl className="crm-booking-details"><div><dt>Customer</dt><dd>{selected.customer_name || "Not added"}</dd></div><div><dt>Phone</dt><dd>{selected.customer_phone || "Not added"}</dd></div><div><dt>Booked on</dt><dd>{selected.booked_at ? new Date(selected.booked_at).toLocaleString("en-IN") : "—"}</dd></div></dl>}
        {canBook ? <button className={selected.status === "booked" ? "crm-secondary-button" : "crm-primary-button"} disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : selected.status === "booked" ? <RefreshCw size={18} /> : <CheckCircle2 size={18} />}{selected.status === "booked" ? "Mark as Available" : "Confirm Booking"}</button> : <p className="crm-viewer-note">Viewer role read-only hai. Booking ke liye admin se access lein.</p>}
      </form>
    </div>}
  </main>;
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
      setMessage("AI ne details taiyar kar di hain. Check karke Create employee dabayein.");
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "AI command read nahi hua"); }
    setBusy(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      await createEmployeeFn({ data: form });
      setCreated(form);
      setForm({ username: "", password: "", role: "sales" });
      setCommand("");
      setMessage("Employee ban gaya. Login details safely share karein.");
      await onChanged();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Employee create nahi hua"); }
    setBusy(false);
  }

  async function changeRole(userId: string, nextRole: CrmRole) {
    setBusy(true);
    try { await updateRoleFn({ data: { userId, role: nextRole } }); await onChanged(); setMessage("Role update ho gaya."); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Role update nahi hua"); }
    setBusy(false);
  }

  async function resetPassword(employee: Employee) {
    const password = window.prompt(`${employee.username} ka naya password (minimum 8 characters)`);
    if (!password) return;
    setBusy(true);
    try { await resetPasswordFn({ data: { userId: employee.id, password } }); setMessage(`${employee.username} ka password reset ho gaya.`); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Password reset nahi hua"); }
    setBusy(false);
  }

  async function removeEmployee(employee: Employee) {
    if (!window.confirm(`${employee.username} ka login delete karna hai?`)) return;
    setBusy(true);
    try { await deleteEmployeeFn({ data: { userId: employee.id } }); await onChanged(); setMessage("Employee login delete ho gaya."); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Employee delete nahi hua"); }
    setBusy(false);
  }

  return <div className="crm-content crm-team-page">
    <section className="crm-welcome"><div><p className="crm-eyebrow">ADMIN CONTROL</p><h1>Team access, <em>simple words mein.</em></h1><p>AI ko boliye ya form bhariye. Employee ko user ID aur password mil jayega.</p></div><Link className="crm-projection-link" to="/skyline-projection">Open Projection</Link></section>
    <div className="crm-admin-grid">
      <section className="crm-ai-panel"><div className="crm-panel-heading"><span><Sparkles size={20} /></span><div><p className="crm-eyebrow">AI ADMIN ASSISTANT</p><h2>Boliye, account details ready hongi.</h2></div></div><textarea value={command} onChange={event => setCommand(event.target.value)} maxLength={400} placeholder={'Jaise: "ravi ko sales role ke saath banao, password Ravi@2026"'} /><button className="crm-ai-button" disabled={busy || command.trim().length < 3} onClick={() => void interpret()}><Bot size={18} /> {busy ? "Reading…" : "AI se details bharein"}</button><small>AI sirf form bharta hai—account aapke confirmation ke baad create hota hai.</small></section>
      <form className="crm-create-panel" onSubmit={event => void submit(event)}><div className="crm-panel-heading"><span><UserPlus size={20} /></span><div><p className="crm-eyebrow">EMPLOYEE ACCOUNT</p><h2>Create login</h2></div></div><label>User ID<input value={form.username} onChange={event => setForm({ ...form, username: event.target.value.toLowerCase() })} pattern="[a-z0-9][a-z0-9._-]{2,31}" required placeholder="jaise: ravi.sales" /></label><label>Password<input value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} minLength={8} maxLength={72} required placeholder="Minimum 8 characters" /></label><label>Role<select value={form.role} onChange={event => setForm({ ...form, role: event.target.value as CrmRole })}>{CRM_ROLES.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}</select></label><button className="crm-primary-button" disabled={busy}><UserPlus size={18} /> Create employee</button></form>
    </div>
    {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}</p>}
    {created && <section className="crm-credentials"><div><KeyRound size={22} /><div><strong>Login ready: {created.username}</strong><span>Password: <code>{created.password}</code></span></div></div><button onClick={() => { void navigator.clipboard.writeText(`User ID: ${created.username}\nPassword: ${created.password}`); }}><Clipboard size={16} /> Copy details</button><button className="crm-icon-button" onClick={() => setCreated(null)} aria-label="Hide credentials"><X size={16} /></button></section>}
    <section className="crm-employees"><div className="crm-inventory-top"><div><h2>Employees</h2><p>{employees.length} login accounts</p></div></div><div className="crm-employee-table"><div className="crm-employee-head"><span>User ID</span><span>Role</span><span>Password</span></div>{employees.map(employee => <div className="crm-employee-row" key={employee.id}><strong>{employee.username}{employee.id === currentUserId && <small>You</small>}</strong><select value={employee.role} disabled={busy || employee.id === currentUserId} onChange={event => void changeRole(employee.id, event.target.value as CrmRole)}>{CRM_ROLES.map(item => <option key={item} value={item}>{roleLabels[item]}</option>)}</select><span className="crm-employee-actions"><button onClick={() => void resetPassword(employee)} disabled={busy}><KeyRound size={15} /> Reset</button>{employee.id !== currentUserId && <button onClick={() => void removeEmployee(employee)} disabled={busy} aria-label={`Delete ${employee.username}`}><X size={15} /></button>}</span></div>)}</div></section>
  </div>;
}
