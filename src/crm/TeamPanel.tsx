import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Copy, Eye, KeyRound, LoaderCircle, MessageCircle, Pencil, Power, RefreshCw, Search, Trash2, UserPlus, X } from "lucide-react";
import { createEmployee, deleteEmployee, resetEmployeePassword, setEmployeeAccess, updateEmployee } from "./admin.functions";
import { formatPhone, normalizePhone, relativeDay } from "./leads";
import { CRM_ROLES, errorText, passwordSchema, roleLabels, roleShortLabels, roleSummaries, suggestPassword, suggestUsername, tidyUsername, usernameSchema, type CrmRole } from "./utils";

export type Employee = { id: string; username: string; full_name: string | null; mobile: string | null; active: boolean; created_at: string; last_sign_in_at: string | null; role: CrmRole };
type Shared = { name: string; username: string; password: string; mobile: string | null; role: CrmRole };
type Props = { employees: Employee[]; loading: boolean; error: string; currentUserId: string; onChanged: () => Promise<void>; onPreview: (role: CrmRole) => void };

/** Admin screen: create a login, share it, change it, switch it off. */
export function TeamPanel({ employees, loading, error, currentUserId, onChanged, onPreview }: Props) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [shared, setShared] = useState<Shared | null>(null);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<CrmRole | "all">("all");
  const open = employees.find(employee => employee.id === openId) ?? null;
  const usedRoles = CRM_ROLES.filter(role => employees.some(employee => employee.role === role));
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    return employees.filter(employee => (roleFilter === "all" || employee.role === roleFilter)
      && (!query || employee.username.includes(query) || employee.full_name?.toLowerCase().includes(query) || employee.mobile?.includes(query)));
  }, [employees, roleFilter, search]);

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">TEAM &amp; LOGINS</p><h1>One login <em>for each person.</em></h1><p>Create a login, send it on WhatsApp, and that person opens their own dashboard.</p></div>
      <div className="crm-welcome-actions">
        <Link className="crm-projection-link" to="/skyline-projection">Open Projection</Link>
        <button className="crm-icon-button" onClick={() => void onChanged()} title="Refresh"><RefreshCw size={17} /></button>
        <button className="crm-primary-button" onClick={() => setAdding(true)}><UserPlus size={18} /> Create login</button>
      </div></section>
    {error && <p className="crm-form-error" role="alert">{error}</p>}
    {message && <p className="crm-toast" role="status"><CheckCircle2 size={17} />{message}<button onClick={() => setMessage("")} aria-label="Dismiss"><X size={15} /></button></p>}

    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Team logins</h2><p>{employees.filter(employee => employee.active).length} active{employees.some(employee => !employee.active) ? ` · ${employees.filter(employee => !employee.active).length} switched off` : ""}</p></div></div>
      <div className="crm-filters">
        <select className="crm-filter-select" value={roleFilter} onChange={event => setRoleFilter(event.target.value as CrmRole | "all")} aria-label="Designation"><option value="all">All designations</option>{usedRoles.map(role => <option key={role} value={role}>{roleShortLabels[role]}</option>)}</select>
        <label className="crm-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, user ID or mobile" aria-label="Search team" /></label>
      </div>
      {loading ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p>
        : !shown.length ? <p className="cp-empty">{employees.length ? "Nobody matches." : "No logins to show."}</p>
        : <div className="cp-table">
          <div className="cp-row cp-head tm-row"><span>Name</span><span>Designation</span><span>Mobile</span><span>Last sign-in</span><span /></div>
          {shown.map(employee => <div key={employee.id} className={`cp-row tm-row${employee.active ? "" : " is-expired"}`}>
            <span className="cp-client"><strong>{employee.full_name || employee.username}{employee.id === currentUserId ? " (you)" : ""}</strong><small>{employee.username}</small></span>
            <span><span className="cp-badges"><i className="cp-tag is-with_us">{roleShortLabels[employee.role]}</i>{!employee.active && <i className="cp-tag">Switched off</i>}</span></span>
            <span>{employee.mobile ? formatPhone(employee.mobile) : "—"}</span>
            <span>{employee.last_sign_in_at ? relativeDay(employee.last_sign_in_at) : "Never signed in"}</span>
            <span className="cp-actions"><button className="crm-secondary-button" onClick={() => setOpenId(employee.id)}><Pencil size={14} /> Manage</button></span>
          </div>)}
        </div>}
    </section>

    <section className="crm-inventory tm-roles">
      <div className="crm-inventory-top"><div><h2>What each designation sees</h2><p>Preview opens that designation's menu and dashboard for you. Channel partner logins are made in Partners.</p></div></div>
      <div className="cp-cards">{CRM_ROLES.filter(role => role !== "admin").map(role => <article key={role} className="cp-card tm-role"><strong>{roleShortLabels[role]}</strong><span>{roleSummaries[role]}</span><button className="crm-link-button" onClick={() => onPreview(role)}><Eye size={14} /> Preview</button></article>)}</div>
    </section>

    {adding && <CreateLogin taken={employees.map(employee => employee.username)} onClose={() => setAdding(false)} onCreated={async result => { setAdding(false); setShared(result); setSearch(""); setRoleFilter("all"); await onChanged(); }} />}
    {open && <ManageLogin key={open.id} employee={open} isSelf={open.id === currentUserId} onClose={() => setOpenId(null)}
      onDone={async (text, result) => { setMessage(text); if (result) { setOpenId(null); setShared(result); } await onChanged(); }} onDeleted={async text => { setOpenId(null); setMessage(text); await onChanged(); }} />}
    {shared && <ShareLogin shared={shared} onClose={() => setShared(null)} />}
  </div>;
}

function Dialog({ title, eyebrow, busy, onClose, children }: { title: string; eyebrow: string; busy?: boolean; onClose: () => void; children: React.ReactNode }) {
  return <div className="crm-modal-backdrop">
    <section className="crm-booking-modal cp-dialog tm-dialog" role="dialog" aria-modal="true" aria-label={title}>
      <button className="crm-modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button>
      <p className="crm-eyebrow">{eyebrow}</p><h2>{title}</h2>
      {children}
    </section>
  </div>;
}

function RoleSelect({ value, disabled, onChange }: { value: CrmRole; disabled?: boolean; onChange: (role: CrmRole) => void }) {
  const roles = CRM_ROLES.includes(value) ? CRM_ROLES : [...CRM_ROLES, value];
  return <label>Designation<select value={value} disabled={disabled} onChange={event => onChange(event.target.value as CrmRole)}>{roles.map(role => <option key={role} value={role}>{roleLabels[role]}</option>)}</select><small>{roleSummaries[value]}</small></label>;
}

function PasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label>Password<span className="tm-password"><input value={value} onChange={event => onChange(event.target.value)} autoComplete="off" spellCheck={false} maxLength={72} /><button type="button" className="crm-secondary-button" onClick={() => onChange(suggestPassword())}><RefreshCw size={14} /> Generate</button></span><small>At least 8 characters.</small></label>;
}

function CreateLogin({ taken, onClose, onCreated }: { taken: string[]; onClose: () => void; onCreated: (shared: Shared) => Promise<void> }) {
  const create = useServerFn(createEmployee);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [role, setRole] = useState<CrmRole>("tele_caller");
  const [typedUsername, setTypedUsername] = useState<string | null>(null);
  const [password, setPassword] = useState(suggestPassword);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const username = typedUsername ?? suggestUsername(fullName, role, taken);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const phone = normalizePhone(mobile);
    const problem = fullName.trim().length < 2 ? "Enter the person's name."
      : phone && !/^[6-9][0-9]{9}$/.test(phone) ? "Enter a 10-digit mobile number, or leave it empty."
      : usernameSchema.safeParse(username).error?.issues[0]?.message
        ?? (taken.includes(username) ? `User ID "${username}" is already taken. Try another one.` : passwordSchema.safeParse(password).error?.issues[0]?.message);
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try {
      await create({ data: { fullName: fullName.trim(), mobile: phone, role, username, password } });
    } catch (cause) { setError(errorText(cause)); setBusy(false); return; }
    await onCreated({ name: fullName.trim(), username, password, mobile: phone || null, role });
  }

  return <Dialog title="Create login" eyebrow="NEW TEAM MEMBER" busy={busy} onClose={onClose}>
    <form className="tm-form" onSubmit={event => void submit(event)} noValidate>
      <label>Full name<input value={fullName} onChange={event => setFullName(event.target.value)} maxLength={80} autoFocus placeholder="e.g. Ravi Kumar" /></label>
      <label>Mobile (optional)<input value={mobile} onChange={event => setMobile(event.target.value)} inputMode="tel" placeholder="To send the login on WhatsApp" /></label>
      <RoleSelect value={role} onChange={setRole} />
      <label>User ID<input value={username} onChange={event => setTypedUsername(tidyUsername(event.target.value))} autoComplete="off" spellCheck={false} placeholder="Filled from the name" /><small>Used to sign in. Small letters, numbers, dot and dash.</small></label>
      <PasswordField value={password} onChange={setPassword} />
      {error && <p className="crm-form-error" role="alert">{error}</p>}
      <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <UserPlus size={17} />} {busy ? "Creating…" : "Create login"}</button>
    </form>
  </Dialog>;
}

function ManageLogin({ employee, isSelf, onClose, onDone, onDeleted }: { employee: Employee; isSelf: boolean; onClose: () => void; onDone: (text: string, shared?: Shared) => Promise<void>; onDeleted: (text: string) => Promise<void> }) {
  const update = useServerFn(updateEmployee);
  const reset = useServerFn(resetEmployeePassword);
  const setAccess = useServerFn(setEmployeeAccess);
  const remove = useServerFn(deleteEmployee);
  const [fullName, setFullName] = useState(employee.full_name ?? "");
  const [mobile, setMobile] = useState(employee.mobile ?? "");
  const [role, setRole] = useState<CrmRole>(employee.role);
  const [password, setPassword] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = employee.full_name || employee.username;

  async function run(action: () => Promise<unknown>, after: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); } catch (cause) { setError(errorText(cause)); setBusy(false); return; }
    setBusy(false);
    await after();
  }

  return <Dialog title={name} eyebrow={`USER ID · ${employee.username}`} busy={busy} onClose={onClose}>
    <form className="tm-form" noValidate onSubmit={event => { event.preventDefault(); void run(() => update({ data: { userId: employee.id, fullName: fullName.trim(), mobile: normalizePhone(mobile), role: role as Exclude<CrmRole, "channel_partner"> } }), async () => { await onDone(`${fullName.trim()} saved.`); onClose(); }); }}>
      <label>Full name<input value={fullName} onChange={event => setFullName(event.target.value)} maxLength={80} /></label>
      <label>Mobile (optional)<input value={mobile} onChange={event => setMobile(event.target.value)} inputMode="tel" /></label>
      <RoleSelect value={role} disabled={isSelf} onChange={setRole} />
      <button className="crm-primary-button" disabled={busy}>Save changes</button>
    </form>
    {error && <p className="crm-form-error" role="alert">{error}</p>}
    <div className="tm-access">
      {password === null ? <button className="crm-secondary-button" disabled={busy} onClick={() => setPassword(suggestPassword())}><KeyRound size={15} /> New password</button>
        : <div className="tm-form"><PasswordField value={password} onChange={setPassword} /><button className="crm-primary-button" disabled={busy || password.length < 8} onClick={() => void run(() => reset({ data: { userId: employee.id, password } }), () => onDone(`Password changed for ${name}.`, { name, username: employee.username, password, mobile: employee.mobile, role: employee.role }))}>Set this password</button></div>}
      {!isSelf && <button className="crm-secondary-button" disabled={busy} onClick={() => void run(() => setAccess({ data: { userId: employee.id, active: !employee.active } }), () => onDone(employee.active ? `${name}'s login is switched off.` : `${name} can sign in again.`))}><Power size={15} /> {employee.active ? "Switch off login" : "Switch on login"}</button>}
      {!isSelf && !confirmDelete && <button className="crm-link-button" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={14} /> Delete login</button>}
    </div>
    {confirmDelete && <div className="tm-delete"><p>Delete {name}'s login for good? Their clients stay in the CRM but will have nobody assigned, and old records will lose their name. If they may come back, switch the login off instead.</p>
      <div className="crm-modal-actions"><button className="crm-secondary-button" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep it</button><button className="crm-primary-button" disabled={busy} onClick={() => void run(() => remove({ data: { userId: employee.id } }), () => onDeleted(`${name}'s login is deleted.`))}>Delete for good</button></div></div>}
  </Dialog>;
}

function ShareLogin({ shared, onClose }: { shared: Shared; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Hello ${shared.name}, your Central Maxima CRM login is ready.\nLogin: ${window.location.origin}/auth\nUser ID: ${shared.username}\nPassword: ${shared.password}\nDesignation: ${roleShortLabels[shared.role]}`;
  return <Dialog title={`${shared.name} is ready to sign in`} eyebrow="SHARE THIS LOGIN" onClose={onClose}>
    <div className="cp-share"><pre>{text}</pre><p className="cp-muted">The password is shown only now. If it is lost, set a new one from Manage.</p>
      <div className="crm-modal-actions">
        <button className="crm-secondary-button" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true)); }}><Copy size={16} /> {copied ? "Copied" : "Copy"}</button>
        <a className="crm-primary-button" href={`https://wa.me/${shared.mobile ? `91${shared.mobile}` : ""}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
      </div></div>
  </Dialog>;
}
