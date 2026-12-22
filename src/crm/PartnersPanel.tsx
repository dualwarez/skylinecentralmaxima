import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Handshake, KeyRound, LoaderCircle, Percent, Plus, Power, RefreshCw, Search, Tag, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { createPartnerLogin, resetPartnerPassword, setPartnerAccess } from "./partner.functions";
import { PartnerBrokerage, PartnerNumbers, parseTerms, type PartnerBooking, type PartnerRow, type PartnerTerms } from "./PartnerPortal";
import { formatPhone, isValidPhone, normalizePhone, staffName, type StaffMember } from "./leads";
import { BROKERAGE_STATE_LABELS, brokerageFor, formatLakh, formatRupees, parseSlabs, type Booking, type OfferSlab, type Partner } from "./partners";
import { isManagerRole, normalizeUsername, type CrmRole } from "./utils";

type Props = { role: CrmRole | null; userId: string | undefined; staff: StaffMember[]; leadNames: Map<string, string>; onMessage: (text: string) => void };
type OfferRow = { id: string; name: string; starts_on: string; ends_on: string; cp_ids: string[]; slabs: OfferSlab[]; active: boolean; notes: string | null };
type Counts = { given: number; duplicates: number; tagged: number };

const EMPTY_PARTNER = { firm_name: "", contact_name: "", mobile: "", email: "", rera_no: "", area: "", notes: "", sourcing_manager_id: "" };

function suggestPassword() {
  const words = ["Maxima", "Skyline", "Tower", "Central", "Thane", "Shil"];
  const bytes = crypto.getRandomValues(new Uint32Array(2));
  return `${words[bytes[0]! % words.length]}@${1000 + (bytes[1]! % 9000)}`;
}

function errorText(cause: unknown) {
  if (cause instanceof Error) return cause.message;
  if (cause && typeof cause === "object" && "message" in cause) return String((cause as { message: unknown }).message);
  return "Something went wrong";
}

/** Channel partners: the Sourcing Manager registers them and gives them a login. */
export function PartnersPanel({ role, userId, staff, leadNames, onMessage }: Props) {
  const head = isManagerRole(role);
  const canSetTerms = role === "admin" || role === "site_head";
  const [partners, setPartners] = useState<Partner[]>([]);
  const [counts, setCounts] = useState<Map<string, Counts>>(new Map());
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [defaultPct, setDefaultPct] = useState(2);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<"mine" | "all">(role === "sourcing_manager" ? "mine" : "all");
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<"partners" | "bookings" | "terms">("partners");

  const load = useCallback(async () => {
    const [partnerRes, subRes, bookingRes, offerRes, settingRes] = await Promise.all([
      supabase.from("crm_channel_partners").select("*").order("firm_name").limit(2000),
      supabase.from("crm_cp_submissions").select("cp_id, status").limit(50000),
      supabase.from("crm_bookings").select("*").order("booked_on", { ascending: false }).limit(5000),
      supabase.from("crm_cp_offers").select("*").order("starts_on", { ascending: false }).limit(200),
      supabase.from("crm_settings").select("value").eq("key", "default_brokerage_pct").maybeSingle(),
    ]);
    const failed = partnerRes.error ?? subRes.error ?? offerRes.error ?? settingRes.error;
    setError(failed ? (failed.code === "42P01" || failed.code === "PGRST205" ? "The channel partner module is not set up in the database yet." : failed.message) : "");
    setPartners(partnerRes.data ?? []);
    const map = new Map<string, Counts>();
    for (const row of subRes.data ?? []) {
      const entry = map.get(row.cp_id) ?? { given: 0, duplicates: 0, tagged: 0 };
      entry.given += 1;
      if (row.status === "duplicate") entry.duplicates += 1;
      map.set(row.cp_id, entry);
    }
    setCounts(map);
    setBookings(bookingRes.data ?? []);
    setOffers((offerRes.data ?? []).map(offer => ({ ...offer, slabs: parseSlabs(offer.slabs) })));
    setDefaultPct(Number(settingRes.data?.value ?? 2));
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    const digits = normalizePhone(query);
    return partners.filter(partner =>
      (scope === "all" || partner.sourcing_manager_id === userId) &&
      (!query || partner.firm_name.toLowerCase().includes(query) || partner.contact_name.toLowerCase().includes(query) || (digits.length >= 4 && partner.mobile.includes(digits)) || partner.area?.toLowerCase().includes(query)));
  }, [partners, scope, search, userId]);
  const open = partners.find(partner => partner.id === openId) ?? null;
  const smOptions = staff.filter(member => member.role === "sourcing_manager");

  const totals = useMemo(() => {
    const mine = partners.filter(partner => scope === "all" || partner.sourcing_manager_id === userId);
    const ids = new Set(mine.map(partner => partner.id));
    const theirBookings = bookings.filter(booking => booking.cp_id && ids.has(booking.cp_id));
    return {
      partners: mine.length,
      withLogin: mine.filter(partner => partner.user_id).length,
      numbers: mine.reduce((sum, partner) => sum + (counts.get(partner.id)?.given ?? 0), 0),
      bookings: theirBookings.length,
      value: theirBookings.reduce((sum, booking) => sum + Number(booking.agreement_value), 0),
    };
  }, [partners, bookings, counts, scope, userId]);

  return <div className="crm-content">
    <section className="crm-welcome"><div><p className="crm-eyebrow">CHANNEL PARTNERS</p><h1>Partners who <em>bring buyers.</em></h1>
      <p>Register a partner, give them a login, and follow every number they share, from first call to brokerage.</p></div>
      <div className="crm-welcome-actions"><button className="crm-icon-button" onClick={() => void load()} title="Refresh"><RefreshCw size={17} /></button>
        <button className="crm-primary-button" onClick={() => setAdding(true)}><Plus size={18} /> Add partner</button></div></section>
    {error && <p className="crm-form-error">{error}</p>}
    <section className="crm-stats crm-stats-4">
      <article><span>Partners</span><strong>{totals.partners}</strong><small>{totals.withLogin} with a login</small></article>
      <article className="is-blocked"><span>Numbers shared</span><strong>{totals.numbers}</strong><small>Across these partners</small></article>
      <article className="is-available"><span>Bookings</span><strong>{totals.bookings}</strong><small>Through partners</small></article>
      <article className="is-booked"><span>Booked value</span><strong className="cp-money">{formatLakh(totals.value)}</strong><small>Agreement value</small></article>
    </section>
    <div className="crm-filters">
      <div className="crm-segmented">
        <button className={view === "partners" ? "is-active" : ""} onClick={() => setView("partners")}>Partners</button>
        <button className={view === "bookings" ? "is-active" : ""} onClick={() => setView("bookings")}>Bookings & brokerage</button>
        <button className={view === "terms" ? "is-active" : ""} onClick={() => setView("terms")}>Rates & offers</button>
      </div>
      {view === "partners" && <>
        <div className="crm-segmented"><button className={scope === "mine" ? "is-active" : ""} onClick={() => setScope("mine")}>My partners</button><button className={scope === "all" ? "is-active" : ""} onClick={() => setScope("all")}>All partners</button></div>
        <label className="crm-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Firm, name, mobile or area" /></label>
      </>}
    </div>

    {loading ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p>
      : view === "partners" ? (!shown.length ? <p className="cp-empty">{partners.length ? "No partners match." : "No partners yet. Add the first one after your meeting."}</p>
        : <div className="cp-cards">{shown.map(partner => {
          const count = counts.get(partner.id);
          const booked = bookings.filter(booking => booking.cp_id === partner.id).length;
          return <button key={partner.id} className={`cp-card${partner.status === "inactive" ? " is-off" : ""}`} onClick={() => setOpenId(partner.id)}>
            <span className="cp-card-top"><strong>{partner.firm_name}</strong><i className={partner.user_id ? (partner.status === "active" ? "is-on" : "is-off") : "is-none"}>{partner.user_id ? (partner.status === "active" ? "Login active" : "Switched off") : "No login yet"}</i></span>
            <span>{partner.contact_name} · {formatPhone(partner.mobile)}</span>
            <small>{[partner.area, staffName(staff, partner.sourcing_manager_id) !== "—" ? `SM: ${staffName(staff, partner.sourcing_manager_id)}` : null].filter(Boolean).join(" · ") || " "}</small>
            <span className="cp-card-stats"><b>{count?.given ?? 0}</b> numbers <b>{count?.duplicates ?? 0}</b> already with us <b>{booked}</b> booked</span>
          </button>;
        })}</div>)
        : view === "bookings" ? <BookingsBoard bookings={bookings} partners={partners} offers={offers} defaultPct={defaultPct} leadNames={leadNames} canEdit={head} onChanged={async text => { onMessage(text); await load(); }} />
          : <TermsBoard canEdit={canSetTerms} defaultPct={defaultPct} offers={offers} partners={partners} onChanged={async text => { onMessage(text); await load(); }} />}

    {adding && <PartnerForm title="Add channel partner" initial={{ ...EMPTY_PARTNER, sourcing_manager_id: role === "sourcing_manager" ? userId ?? "" : "" }} smOptions={smOptions} canPickSm={head} canSetPct={canSetTerms}
      onClose={() => setAdding(false)} onSaved={async (id, text) => { setAdding(false); onMessage(text); await load(); setOpenId(id); }} />}
    {open && <PartnerDetail partner={open} staff={staff} smOptions={smOptions} head={head} canSetPct={canSetTerms} canManage={head || open.sourcing_manager_id === userId}
      onClose={() => setOpenId(null)} onChanged={async text => { onMessage(text); await load(); }} />}
  </div>;
}

// Add / edit ---------------------------------------------------------------------------

type PartnerValues = typeof EMPTY_PARTNER & { brokerage_pct?: string };

function PartnerForm({ title, initial, partnerId, smOptions, canPickSm, canSetPct, onClose, onSaved }: {
  title: string; initial: PartnerValues; partnerId?: string; smOptions: StaffMember[]; canPickSm: boolean; canSetPct: boolean;
  onClose: () => void; onSaved: (id: string, text: string) => Promise<void>;
}) {
  const [values, setValues] = useState<PartnerValues>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof PartnerValues) => (event: { target: { value: string } }) => setValues(current => ({ ...current, [key]: event.target.value }));
  async function save(event: FormEvent) {
    event.preventDefault();
    const mobile = normalizePhone(values.mobile);
    if (!values.firm_name.trim() || !values.contact_name.trim()) { setError("Firm name and contact person are required."); return; }
    if (!isValidPhone(mobile)) { setError("Enter a valid 10-digit mobile number."); return; }
    const pct = values.brokerage_pct?.trim() ? Number(values.brokerage_pct) : null;
    if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 20)) { setError("Brokerage % must be between 0 and 20."); return; }
    const row = {
      firm_name: values.firm_name.trim(), contact_name: values.contact_name.trim(), mobile,
      email: values.email.trim() || null, rera_no: values.rera_no.trim() || null, area: values.area.trim() || null, notes: values.notes.trim() || null,
      ...(canPickSm || !partnerId ? { sourcing_manager_id: values.sourcing_manager_id || null } : {}),
      ...(canSetPct ? { brokerage_pct: pct } : {}),
    };
    setBusy(true);
    const result = partnerId
      ? await supabase.from("crm_channel_partners").update(row).eq("id", partnerId).select("id").single()
      : await supabase.from("crm_channel_partners").insert(row).select("id").single();
    setBusy(false);
    if (result.error) { setError(result.error.code === "23505" ? "A partner with this mobile number is already registered." : result.error.message); return; }
    await onSaved(result.data.id, partnerId ? `${row.firm_name} updated.` : `${row.firm_name} added. Now create their login.`);
  }
  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="crm-booking-modal cp-dialog cp-wide-dialog" onSubmit={save}>
      <button type="button" className="crm-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <p className="crm-eyebrow">CHANNEL PARTNER</p><h2>{title}</h2>
      <div className="cp-form-grid">
        <label>Firm name<input value={values.firm_name} onChange={set("firm_name")} maxLength={120} required placeholder="e.g. Shree Realty" /></label>
        <label>Contact person<input value={values.contact_name} onChange={set("contact_name")} maxLength={80} required placeholder="Full name" /></label>
        <label>Mobile<input value={values.mobile} onChange={set("mobile")} inputMode="tel" required placeholder="10-digit mobile" /></label>
        <label>Email <small>optional</small><input type="email" value={values.email} onChange={set("email")} maxLength={120} /></label>
        <label>MahaRERA agent no. <small>optional</small><input value={values.rera_no} onChange={set("rera_no")} maxLength={40} placeholder="A5xxxxxxxxx" /></label>
        <label>Area <small>optional</small><input value={values.area} onChange={set("area")} maxLength={80} placeholder="e.g. Dombivli East" /></label>
        {canPickSm && <label>Sourcing Manager<select value={values.sourcing_manager_id} onChange={set("sourcing_manager_id")}><option value="">Not assigned</option>{smOptions.map(member => <option key={member.id} value={member.id}>{member.username}</option>)}</select></label>}
        {canSetPct && <label>Special brokerage % <small>blank = default</small><input value={values.brokerage_pct ?? ""} onChange={set("brokerage_pct")} inputMode="decimal" placeholder="e.g. 2.5" /></label>}
        <label className="crm-wide">Notes <small>optional</small><input value={values.notes} onChange={set("notes")} maxLength={1000} placeholder="Team size, projects they sell, meeting notes" /></label>
      </div>
      {error && <p className="crm-form-error">{error}</p>}
      <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Check size={17} />} Save partner</button>
    </form>
  </div>;
}

// Partner detail -----------------------------------------------------------------------

function PartnerDetail({ partner, staff, smOptions, head, canSetPct, canManage, onClose, onChanged }: {
  partner: Partner; staff: StaffMember[]; smOptions: StaffMember[]; head: boolean; canSetPct: boolean; canManage: boolean;
  onClose: () => void; onChanged: (text: string) => Promise<void>;
}) {
  const createLogin = useServerFn(createPartnerLogin);
  const resetPassword = useServerFn(resetPartnerPassword);
  const setAccess = useServerFn(setPartnerAccess);
  const [tab, setTab] = useState<"numbers" | "brokerage" | "login">(partner.user_id ? "numbers" : "login");
  const [rows, setRows] = useState<PartnerRow[]>([]);
  const [bookings, setBookings] = useState<PartnerBooking[]>([]);
  const [terms, setTerms] = useState<PartnerTerms>({ default_pct: 0, cp_pct: null, offers: [] });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(normalizeUsername(partner.firm_name.split(/\s+/)[0]?.replace(/[^a-z0-9]/gi, "") ?? "") + "." + partner.mobile.slice(-4));
  const [password, setPassword] = useState(suggestPassword);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shared, setShared] = useState<{ username: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [rowsRes, bookingRes, termsRes] = await Promise.all([
        supabase.rpc("crm_cp_dashboard", { _cp_id: partner.id }), supabase.rpc("crm_cp_bookings", { _cp_id: partner.id }), supabase.rpc("crm_cp_terms", { _cp_id: partner.id }),
      ]);
      if (!active) return;
      setRows(rowsRes.data ?? []);
      setBookings(bookingRes.data ?? []);
      setTerms(parseTerms(termsRes.data));
      if (rowsRes.error && canManage) setError(rowsRes.error.message);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [partner.id, canManage]);

  const loginLink = typeof window === "undefined" ? "" : `${window.location.origin}/auth`;
  const shareText = shared ? `Welcome to the Skyline Central Maxima partner portal.\nLogin: ${loginLink}\nUser ID: ${shared.username}\nPassword: ${shared.password}\nUpload your client numbers, follow their calls and visits, and track your brokerage.` : "";

  async function run(action: () => Promise<unknown>, done: string, sharePassword?: string) {
    setBusy(true); setError("");
    try {
      const result = await action() as { username?: string } | undefined;
      if (sharePassword && result?.username) setShared({ username: result.username, password: sharePassword });
      await onChanged(done);
    }
    catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  }

  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="crm-booking-modal crm-lead-modal cp-detail" role="dialog" aria-modal="true" aria-label={partner.firm_name}>
      <button className="crm-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <p className="crm-eyebrow"><Handshake size={13} /> CHANNEL PARTNER{partner.status === "inactive" ? " · SWITCHED OFF" : ""}</p>
      <h2>{partner.firm_name}</h2>
      <p className="cp-muted">{partner.contact_name} · <a href={`tel:${partner.mobile}`}>{formatPhone(partner.mobile)}</a>{partner.email ? ` · ${partner.email}` : ""}{partner.rera_no ? ` · RERA ${partner.rera_no}` : ""}</p>
      <div className="cp-facts">
        <span><small>Sourcing Manager</small>{staffName(staff, partner.sourcing_manager_id)}</span>
        <span><small>Area</small>{partner.area ?? "—"}</span>
        <span><small>Brokerage</small>{partner.brokerage_pct !== null ? `${partner.brokerage_pct}% (special)` : `${terms.default_pct}% (default)`}</span>
        <span><small>Added</small>{new Date(partner.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
        {canManage && <button className="crm-link-button" onClick={() => setEditing(true)}>Edit details</button>}
      </div>
      {partner.notes && <p className="cp-note-line">{partner.notes}</p>}
      <div className="crm-segmented crm-lead-tabs" role="tablist">
        <button className={tab === "numbers" ? "is-active" : ""} onClick={() => setTab("numbers")}>Numbers ({rows.length})</button>
        <button className={tab === "brokerage" ? "is-active" : ""} onClick={() => setTab("brokerage")}>Bookings ({bookings.length})</button>
        {canManage && <button className={tab === "login" ? "is-active" : ""} onClick={() => setTab("login")}><KeyRound size={14} /> Login</button>}
      </div>
      {loading ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p>
        : tab === "numbers" ? <PartnerNumbers rows={rows} />
          : tab === "brokerage" ? <PartnerBrokerage bookings={bookings} terms={terms} />
            : <div className="cp-login">
              {shared ? <div className="cp-share">
                <p className="crm-eyebrow">SHARE WITH THE PARTNER</p>
                <pre>{shareText}</pre>
                <div className="crm-modal-actions">
                  <button className="crm-secondary-button" onClick={() => { void navigator.clipboard.writeText(shareText).then(() => setCopied(true)); }}><Copy size={16} /> {copied ? "Copied" : "Copy"}</button>
                  <a className="crm-primary-button" href={`https://wa.me/91${partner.mobile}?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
                </div>
                <p className="cp-muted">The password is shown only now. If it is lost, reset it here.</p>
              </div>
                : !partner.user_id ? <form className="cp-form-grid" onSubmit={event => { event.preventDefault(); void run(() => createLogin({ data: { partnerId: partner.id, username, password } }), `Login created for ${partner.firm_name}.`, password); }}>
                  <p className="crm-wide cp-muted">Create the partner's login, then share the link, user ID and password with them.</p>
                  <label>User ID<input value={username} onChange={event => setUsername(event.target.value.toLowerCase())} pattern="[a-z0-9][a-z0-9._-]{2,31}" required /></label>
                  <label>Password<span className="cp-pass"><input value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={72} required /><button type="button" className="crm-icon-button" onClick={() => setPassword(suggestPassword())} title="New password"><RefreshCw size={15} /></button></span></label>
                  <button className="crm-primary-button crm-wide" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <KeyRound size={17} />} Create login</button>
                </form>
                  : <div className="cp-form-grid">
                    <p className="crm-wide cp-muted">This partner has a login. If they forget the password, reset it here: the user ID and new password are shown to share again.</p>
                    <label>New password<span className="cp-pass"><input value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={72} /><button type="button" className="crm-icon-button" onClick={() => setPassword(suggestPassword())} title="New password"><RefreshCw size={15} /></button></span></label>
                    <button className="crm-secondary-button" disabled={busy || password.length < 8} onClick={() => void run(() => resetPassword({ data: { partnerId: partner.id, password } }), `Password reset for ${partner.firm_name}.`, password)}><KeyRound size={16} /> Reset password</button>
                    <button className={partner.status === "active" ? "crm-secondary-button cp-danger" : "crm-primary-button"} disabled={busy}
                      onClick={() => { if (partner.status === "active" && !window.confirm(`Switch off ${partner.firm_name}'s login? Their numbers and history stay.`)) return; void run(() => setAccess({ data: { partnerId: partner.id, active: partner.status !== "active" } }), partner.status === "active" ? "Partner login switched off." : "Partner login switched on."); }}>
                      <Power size={16} /> {partner.status === "active" ? "Switch off login" : "Switch on login"}</button>
                  </div>}
              {error && <p className="crm-form-error">{error}</p>}
            </div>}
    </section>
    {editing && <PartnerForm title="Edit partner" partnerId={partner.id} smOptions={smOptions} canPickSm={head} canSetPct={canSetPct}
      initial={{ firm_name: partner.firm_name, contact_name: partner.contact_name, mobile: partner.mobile, email: partner.email ?? "", rera_no: partner.rera_no ?? "", area: partner.area ?? "", notes: partner.notes ?? "", sourcing_manager_id: partner.sourcing_manager_id ?? "", brokerage_pct: partner.brokerage_pct === null ? "" : String(partner.brokerage_pct) }}
      onClose={() => setEditing(false)} onSaved={async (_id, text) => { setEditing(false); await onChanged(text); }} />}
  </div>;
}

// Bookings board ------------------------------------------------------------------------

function BookingsBoard({ bookings, partners, offers, defaultPct, leadNames, canEdit, onChanged }: {
  bookings: Booking[]; partners: Partner[]; offers: OfferRow[]; defaultPct: number; leadNames: Map<string, string>; canEdit: boolean; onChanged: (text: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<"all" | "ready" | "waiting" | "released">("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [paid, setPaid] = useState("");
  const [override, setOverride] = useState("");
  const [busy, setBusy] = useState(false);
  const partnerBookings = bookings.filter(booking => booking.cp_id);
  const lines = partnerBookings.map(booking => {
    const partner = partners.find(item => item.id === booking.cp_id);
    return { booking, partner, line: brokerageFor(booking, bookings, offers, partner?.brokerage_pct ?? null, defaultPct) };
  }).filter(item => filter === "all" || item.line.state === filter);

  async function save(booking: Booking, patch: Partial<Booking>, text: string) {
    setBusy(true);
    const { error } = await supabase.from("crm_bookings").update(patch).eq("id", booking.id);
    setBusy(false);
    if (error) { await onChanged(error.message); return; }
    setEditing(null);
    await onChanged(text);
  }

  return <section className="crm-inventory">
    <div className="crm-inventory-top"><div><h2>Partner bookings</h2><p>Brokerage is ready to release once 30% of the agreement value is received.</p></div>
      <div className="crm-segmented">{(["all", "ready", "waiting", "released"] as const).map(key => <button key={key} className={filter === key ? "is-active" : ""} onClick={() => setFilter(key)}>{key === "all" ? "All" : BROKERAGE_STATE_LABELS[key]}</button>)}</div></div>
    {!lines.length ? <p className="cp-empty">No partner bookings{filter === "all" ? " yet. Bookings are recorded from the client's record." : " here."}</p> : <div className="cp-table">
      <div className="cp-row cp-head cp-board-row"><span>Client · Partner</span><span>Unit</span><span>Value · Paid</span><span>Brokerage</span><span>Status</span></div>
      {lines.map(({ booking, partner, line }) => <div key={booking.id} className="cp-row cp-board-row">
        <span className="cp-client"><strong>{leadNames.get(booking.lead_id) ?? "Client"}</strong><small>{partner?.firm_name ?? "—"} · {new Date(booking.booked_on).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></span>
        <span>{booking.unit_label ?? "—"}</span>
        <span>{formatLakh(booking.agreement_value)}<small>{formatRupees(booking.payment_received)} paid ({Math.round(line.paidShare * 100)}%)</small></span>
        <span><b>{formatRupees(line.amount)}</b><small>{line.pct}% · {line.basis}</small></span>
        <span className="cp-board-actions"><i className={`cp-state is-${line.state}`}>{BROKERAGE_STATE_LABELS[line.state]}</i>
          {canEdit && editing !== booking.id && <button className="crm-link-button" onClick={() => { setEditing(booking.id); setPaid(String(booking.payment_received)); setOverride(booking.brokerage_pct_override === null ? "" : String(booking.brokerage_pct_override)); }}>Update</button>}
          {canEdit && line.state === "ready" && <button className="crm-secondary-button" disabled={busy} onClick={() => { if (window.confirm(`Mark ${formatRupees(line.amount)} brokerage for ${partner?.firm_name ?? "this partner"} as released?`)) void save(booking, { brokerage_status: "released" }, "Brokerage marked as released."); }}><Check size={14} /> Release</button>}</span>
        {editing === booking.id && <form className="cp-inline-edit" onSubmit={event => {
          event.preventDefault();
          const paidValue = Number(paid); const pct = override.trim() ? Number(override) : null;
          if (!Number.isFinite(paidValue) || paidValue < 0) return;
          if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 20)) return;
          void save(booking, { payment_received: paidValue, brokerage_pct_override: pct }, "Booking updated.");
        }}>
          <label>Payment received (₹)<input value={paid} onChange={event => setPaid(event.target.value)} inputMode="numeric" /></label>
          <label>Brokerage % for this booking <small>blank = automatic</small><input value={override} onChange={event => setOverride(event.target.value)} inputMode="decimal" /></label>
          <button className="crm-primary-button" disabled={busy}>Save</button><button type="button" className="crm-secondary-button" onClick={() => setEditing(null)}>Cancel</button>
        </form>}
      </div>)}
    </div>}
  </section>;
}

// Rates and offers ----------------------------------------------------------------------

function TermsBoard({ canEdit, defaultPct, offers, partners, onChanged }: { canEdit: boolean; defaultPct: number; offers: OfferRow[]; partners: Partner[]; onChanged: (text: string) => Promise<void> }) {
  const [pct, setPct] = useState(String(defaultPct));
  const [offer, setOffer] = useState<OfferRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setPct(String(defaultPct)), [defaultPct]);
  const today = new Date().toISOString().slice(0, 10);

  async function saveDefault(event: FormEvent) {
    event.preventDefault();
    const value = Number(pct);
    if (!Number.isFinite(value) || value < 0 || value > 20) { setError("Enter a % between 0 and 20."); return; }
    setBusy(true);
    const { error: saveError } = await supabase.from("crm_settings").upsert({ key: "default_brokerage_pct", value, updated_at: new Date().toISOString() });
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setError(""); await onChanged(`Default brokerage set to ${value}%.`);
  }

  async function saveOffer(event: FormEvent) {
    event.preventDefault();
    if (!offer) return;
    const slabs = offer.slabs.filter(slab => slab.min_bookings >= 1 && slab.pct >= 0);
    if (!offer.name.trim() || !offer.starts_on || !offer.ends_on || offer.ends_on < offer.starts_on) { setError("Give the offer a name and valid dates."); return; }
    if (!slabs.length) { setError("Add at least one slab."); return; }
    const row = { name: offer.name.trim(), starts_on: offer.starts_on, ends_on: offer.ends_on, cp_ids: offer.cp_ids, slabs, active: offer.active, notes: offer.notes?.trim() || null };
    setBusy(true);
    const { error: saveError } = offer.id ? await supabase.from("crm_cp_offers").update(row).eq("id", offer.id) : await supabase.from("crm_cp_offers").insert(row);
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setError(""); setOffer(null); await onChanged(`Offer "${row.name}" saved.`);
  }

  async function removeOffer(item: OfferRow) {
    if (!window.confirm(`Delete the offer "${item.name}"? Brokerage on its bookings will go back to the normal rate.`)) return;
    const { error: deleteError } = await supabase.from("crm_cp_offers").delete().eq("id", item.id);
    await onChanged(deleteError ? deleteError.message : "Offer deleted.");
  }

  const newOffer = (): OfferRow => ({ id: "", name: "", starts_on: today, ends_on: today, cp_ids: [], slabs: [{ min_bookings: 1, pct: defaultPct }, { min_bookings: 3, pct: defaultPct + 0.5 }], active: true, notes: "" });

  return <div className="cp-terms-board">
    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Default brokerage</h2><p>Used for every partner without a special rate, when no offer applies. A booking can still have its own %.</p></div></div>
      <form className="cp-default" onSubmit={saveDefault}>
        <label className="crm-input-with-icon"><Percent size={16} /><input value={pct} onChange={event => setPct(event.target.value)} inputMode="decimal" disabled={!canEdit} /></label>
        {canEdit && <button className="crm-primary-button" disabled={busy}>Save</button>}
        <small>Special rates: {partners.filter(partner => partner.brokerage_pct !== null).map(partner => `${partner.firm_name} ${partner.brokerage_pct}%`).join(", ") || "none"}</small>
      </form>
    </section>
    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Offers</h2><p>Festive or monthly schemes. A slab is reached by the number of bookings a partner makes within the offer dates, and then applies to all of those bookings. An offer only ever raises the rate.</p></div>
        {canEdit && !offer && <button className="crm-primary-button" onClick={() => setOffer(newOffer())}><Plus size={17} /> New offer</button>}</div>
      {offer && <form className="cp-offer-form" onSubmit={saveOffer}>
        <div className="cp-form-grid">
          <label>Offer name<input value={offer.name} onChange={event => setOffer({ ...offer, name: event.target.value })} maxLength={80} placeholder="e.g. Diwali bonanza" required /></label>
          <label>For<select value={offer.cp_ids.length ? "some" : "all"} onChange={event => setOffer({ ...offer, cp_ids: event.target.value === "all" ? [] : partners.slice(0, 1).map(partner => partner.id) })}><option value="all">All partners</option><option value="some">Chosen partners</option></select></label>
          <label>From<input type="date" value={offer.starts_on} onChange={event => setOffer({ ...offer, starts_on: event.target.value })} required /></label>
          <label>To<input type="date" value={offer.ends_on} min={offer.starts_on} onChange={event => setOffer({ ...offer, ends_on: event.target.value })} required /></label>
        </div>
        {offer.cp_ids.length > 0 && <div className="cp-pick">{partners.map(partner => <label key={partner.id} className={`crm-check${offer.cp_ids.includes(partner.id) ? " is-checked" : ""}`}><input type="checkbox" checked={offer.cp_ids.includes(partner.id)}
          onChange={event => setOffer({ ...offer, cp_ids: event.target.checked ? [...offer.cp_ids, partner.id] : offer.cp_ids.filter(id => id !== partner.id) })} />{partner.firm_name}</label>)}</div>}
        <div className="cp-slabs"><p className="crm-eyebrow">SLABS</p>
          {offer.slabs.map((slab, index) => <div key={index} className="cp-slab">
            <label>From booking no.<input type="number" min={1} value={slab.min_bookings} onChange={event => setOffer({ ...offer, slabs: offer.slabs.map((item, at) => at === index ? { ...item, min_bookings: Number(event.target.value) } : item) })} /></label>
            <label>Brokerage %<input type="number" min={0} max={20} step={0.05} value={slab.pct} onChange={event => setOffer({ ...offer, slabs: offer.slabs.map((item, at) => at === index ? { ...item, pct: Number(event.target.value) } : item) })} /></label>
            <button type="button" className="crm-icon-button" onClick={() => setOffer({ ...offer, slabs: offer.slabs.filter((_, at) => at !== index) })} title="Remove slab"><Trash2 size={15} /></button>
          </div>)}
          <button type="button" className="crm-link-button" onClick={() => setOffer({ ...offer, slabs: [...offer.slabs, { min_bookings: (offer.slabs.at(-1)?.min_bookings ?? 0) + 1, pct: offer.slabs.at(-1)?.pct ?? defaultPct }] })}><Plus size={14} /> Add slab</button>
        </div>
        <label>Note for partners <small>optional</small><input value={offer.notes ?? ""} onChange={event => setOffer({ ...offer, notes: event.target.value })} maxLength={500} placeholder="e.g. Valid on bookings with 10% paid in the offer period" /></label>
        <label className={`crm-check${offer.active ? " is-checked" : ""}`}><input type="checkbox" checked={offer.active} onChange={event => setOffer({ ...offer, active: event.target.checked })} /> Offer is on</label>
        {error && <p className="crm-form-error">{error}</p>}
        <div className="crm-modal-actions"><button type="button" className="crm-secondary-button" onClick={() => { setOffer(null); setError(""); }}>Cancel</button><button className="crm-primary-button" disabled={busy}><Check size={17} /> Save offer</button></div>
      </form>}
      {!offers.length && !offer ? <p className="cp-empty">No offers. Partners get their normal rate.</p> : <div className="cp-offers">{offers.map(item => <article key={item.id} className={`cp-offer${!item.active || item.ends_on < today ? " is-over" : ""}`}>
        <span className="cp-card-top"><strong><Tag size={14} /> {item.name}</strong><i>{!item.active ? "Off" : item.ends_on < today ? "Ended" : item.starts_on > today ? "Upcoming" : "Running"}</i></span>
        <small>{item.starts_on} → {item.ends_on} · {item.cp_ids.length ? `${item.cp_ids.length} partner${item.cp_ids.length === 1 ? "" : "s"}` : "All partners"}</small>
        <ul>{item.slabs.map(slab => <li key={slab.min_bookings}><b>{slab.min_bookings}+ booking{slab.min_bookings === 1 ? "" : "s"}</b> → {slab.pct}%</li>)}</ul>
        {canEdit && <span className="cp-board-actions"><button className="crm-link-button" onClick={() => setOffer(item)}>Edit</button><button className="crm-link-button" onClick={() => void removeOffer(item)}>Delete</button></span>}
      </article>)}</div>}
      {!canEdit && <p className="cp-muted">Only the Site Head or an admin can change rates and offers.</p>}
    </section>
  </div>;
}
