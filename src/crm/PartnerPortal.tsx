import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BadgeCheck, CalendarPlus, Check, ClipboardList, Copy, FileUp, Gauge, Handshake, IndianRupee, LoaderCircle, LogOut, MessageSquarePlus, Plus, RefreshCw, Search, Trash2, Upload, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IMG } from "@/deck/data";
import type { Database } from "@/integrations/supabase/types";
import { StageBadge, TempBadge } from "./LeadBadges";
import { OUTCOME_LABELS, VISIT_STATUS_LABELS, formatPhone, fromLocalInput, label, relativeDay, toLocalInput } from "./leads";
import {
  BROKERAGE_STATE_LABELS, CHECK_LABELS, TAG_STATE_LABELS, brokerageFor, cleanMobile, dedupeRows, formatLakh, formatRupees, parseSlabs, rowsFromTable, rowsFromText, tagDaysLeft,
  type CheckResult, type OfferSlab, type UploadRow,
} from "./partners";
import "./crm.css";

export type PartnerRow = Database["public"]["Functions"]["crm_cp_dashboard"]["Returns"][number];
export type PartnerBooking = Database["public"]["Functions"]["crm_cp_bookings"]["Returns"][number];
export type PartnerTerms = { default_pct: number; cp_pct: number | null; offers: { id: string; name: string; starts_on: string; ends_on: string; cp_ids: string[]; slabs: OfferSlab[]; active: boolean; notes: string | null }[] };
type Profile = Database["public"]["Functions"]["crm_cp_profile"]["Returns"][number];
type PortalTab = "dashboard" | "add" | "brokerage";
type RowFilter = "all" | "active" | "with_us" | "follow" | "visits" | "booked" | "expired";

const CP_TEMPS = [
  { value: "hot", label: "Hot" }, { value: "warm", label: "Warm" }, { value: "cold", label: "Cold" }, { value: "lost", label: "Not interested" },
] as const;

type RawTerms = { default_pct?: unknown; cp_pct?: unknown; offers?: unknown };
type RawOffer = { id?: unknown; name?: unknown; starts_on?: unknown; ends_on?: unknown; cp_ids?: unknown; slabs?: unknown; active?: unknown; notes?: unknown };

export function parseTerms(value: unknown): PartnerTerms {
  const raw = (value ?? {}) as RawTerms;
  const offers = Array.isArray(raw.offers) ? raw.offers as RawOffer[] : [];
  return {
    default_pct: Number(raw.default_pct ?? 0) || 0,
    cp_pct: raw.cp_pct === null || raw.cp_pct === undefined ? null : Number(raw.cp_pct),
    offers: offers.map(offer => ({
      id: String(offer.id), name: String(offer.name ?? "Offer"), starts_on: String(offer.starts_on), ends_on: String(offer.ends_on),
      // The server only returns offers that apply to this partner.
      cp_ids: [], slabs: parseSlabs(offer.slabs), active: offer.active !== false, notes: typeof offer.notes === "string" ? offer.notes : null,
    })),
  };
}

function errorText(cause: unknown) {
  const text = cause instanceof Error ? cause.message : typeof cause === "object" && cause && "message" in cause ? String((cause as { message: unknown }).message) : "Something went wrong";
  return text.replace(/^.*?ERROR:\s*/, "");
}

// Reading files -------------------------------------------------------------------

async function readPdfText(file: File) {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const lines: string[] = [];
  for (let pageNo = 1; pageNo <= Math.min(doc.numPages, 60); pageNo++) {
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; text: string }[]>();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 3) * 3;
      rows.set(y, [...(rows.get(y) ?? []), { x: item.transform[4], text: item.str }]);
    }
    for (const y of [...rows.keys()].sort((a, b) => b - a)) lines.push(rows.get(y)!.sort((a, b) => a.x - b.x).map(part => part.text).join("  "));
  }
  return lines.join("\n");
}

export async function readUploadFile(file: File): Promise<UploadRow[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) {
    const text = await readPdfText(file);
    if (!text.trim()) throw new Error("This PDF has no readable text (it may be a scanned image). Please send it as Excel or paste the list.");
    return rowsFromText(text);
  }
  if (name.endsWith(".txt")) return rowsFromText(await file.text());
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const rows: UploadRow[] = [];
  for (const sheetName of book.SheetNames) {
    const sheet = book.Sheets[sheetName];
    if (sheet) rows.push(...rowsFromTable(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" })));
  }
  return dedupeRows(rows);
}

// Numbers table (partner portal and staff view) -----------------------------------

export function PartnerNumbers({ rows, onFeedback, onBook }: { rows: PartnerRow[]; onFeedback?: (row: PartnerRow) => void; onBook?: (row: PartnerRow) => void }) {
  const [filter, setFilter] = useState<RowFilter>("all");
  const [search, setSearch] = useState("");
  const counts = useMemo(() => ({
    all: rows.length,
    active: rows.filter(row => row.tag_state === "active").length,
    with_us: rows.filter(row => row.tag_state === "with_us").length,
    follow: rows.filter(row => row.next_follow_up_at || row.cp_follow_up_at).length,
    visits: rows.filter(row => row.visit_code).length,
    booked: rows.filter(row => row.booked_on).length,
    expired: rows.filter(row => row.tag_state === "expired").length,
  }), [rows]);
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    const digits = query.replace(/\D/g, "");
    return rows.filter(row =>
      (filter === "all" || (filter === "follow" ? row.next_follow_up_at || row.cp_follow_up_at : filter === "visits" ? row.visit_code : filter === "booked" ? row.booked_on : row.tag_state === filter)) &&
      (!query || row.name?.toLowerCase().includes(query) || (digits.length >= 3 && row.phone.includes(digits))));
  }, [rows, filter, search]);
  const filters: [RowFilter, string][] = [["all", "All"], ["active", "Tagged to you"], ["with_us", "Already with us"], ["follow", "Follow-ups"], ["visits", "Site visits"], ["booked", "Booked"], ["expired", "Tag ended"]];

  return <section className="crm-inventory cp-numbers">
    <div className="crm-filters cp-filters">
      <div className="crm-segmented cp-chips">{filters.map(([key, text]) => <button key={key} className={filter === key ? "is-active" : ""} onClick={() => setFilter(key)}>{text} <b>{counts[key]}</b></button>)}</div>
      <label className="crm-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name or number" /></label>
    </div>
    {!shown.length ? <p className="cp-empty">{rows.length ? "No numbers match this filter." : "No numbers yet. Add your first list from Add numbers."}</p>
      : <div className="cp-table">
        <div className="cp-row cp-head"><span>Client</span><span>Our team</span><span>Site visit</span><span>Your notes</span><span /></div>
        {shown.map(row => {
          const days = tagDaysLeft(row.tag_until);
          const ours = row.tag_state === "active" || row.tag_state === "permanent";
          return <div key={row.row_id} className={`cp-row is-${row.tag_state}`}>
            <span className="cp-client"><strong>{row.name || "—"}</strong><small>{formatPhone(row.phone)}</small>
              <i className={`cp-tag is-${row.tag_state}`}>{TAG_STATE_LABELS[row.tag_state] ?? row.tag_state}{row.tag_state === "active" && days !== null && Number.isFinite(days) ? ` · ${days} day${days === 1 ? "" : "s"} left` : ""}</i></span>
            <span className="cp-status">{ours ? <>
              <span className="cp-badges">{row.stage && <StageBadge stage={row.stage} />}<TempBadge temperature={row.temperature} /></span>
              <small>{row.call_count ? `${row.call_count} call${row.call_count === 1 ? "" : "s"}${row.last_outcome ? ` · ${label(OUTCOME_LABELS, row.last_outcome)}` : ""}${row.last_called_at ? ` · ${relativeDay(row.last_called_at)}` : ""}` : "Not called yet"}</small>
              {row.next_follow_up_at && <small>Follow-up {relativeDay(row.next_follow_up_at)}</small>}
              {row.booked_on && <small className="cp-booked"><BadgeCheck size={13} /> Booked {formatLakh(row.booked_value)}</small>}
            </> : <small>{row.tag_state === "with_us" ? "Already in our database. You can still reach this client yourself." : "Tag ended: 45 days passed without feedback or a visit."}</small>}</span>
            <span className="cp-visit">{row.visit_code ? <><b className="svf-code-chip">{row.visit_code}</b><small>{row.visit_at ? new Date(row.visit_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : ""}</small><small>{label(VISIT_STATUS_LABELS, row.visit_status)}</small></> : <small>—</small>}</span>
            <span className="cp-note">{row.cp_feedback_at ? <>{row.cp_temperature && <i className={`cp-temp is-${row.cp_temperature}`}>{CP_TEMPS.find(item => item.value === row.cp_temperature)?.label}</i>}<small>{row.cp_feedback ?? ""}</small>{row.cp_follow_up_at && <small>Your follow-up {relativeDay(row.cp_follow_up_at)}</small>}</> : <small>—</small>}</span>
            <span className="cp-actions">
              {onFeedback && <button className="crm-icon-button" title="Add your feedback" onClick={() => onFeedback(row)}><MessageSquarePlus size={16} /></button>}
              {onBook && !row.booked_on && <button className="crm-icon-button" title="Book a site visit" onClick={() => onBook(row)}><CalendarPlus size={16} /></button>}
            </span>
          </div>;
        })}
      </div>}
  </section>;
}

// Brokerage -------------------------------------------------------------------------

export function PartnerBrokerage({ bookings, terms }: { bookings: PartnerBooking[]; terms: PartnerTerms }) {
  const lines = bookings.map(booking => ({ booking, line: brokerageFor(booking, bookings, terms.offers, terms.cp_pct, terms.default_pct) }));
  const total = lines.reduce((sum, item) => sum + item.line.amount, 0);
  const released = lines.filter(item => item.line.state === "released").reduce((sum, item) => sum + item.line.amount, 0);
  const ready = lines.filter(item => item.line.state === "ready").reduce((sum, item) => sum + item.line.amount, 0);
  const today = new Date().toISOString().slice(0, 10);
  const running = terms.offers.filter(offer => offer.active && offer.ends_on >= today);
  return <>
    <section className="crm-stats crm-stats-4">
      <article><span>Bookings</span><strong>{bookings.length}</strong><small>{formatLakh(bookings.reduce((sum, item) => sum + Number(item.agreement_value), 0))} total value</small></article>
      <article className="is-booked"><span>Brokerage earned</span><strong className="cp-money">{formatRupees(total)}</strong><small>On all bookings</small></article>
      <article className="is-available"><span>Ready to release</span><strong className="cp-money">{formatRupees(ready)}</strong><small>30% payment received</small></article>
      <article><span>Released</span><strong className="cp-money">{formatRupees(released)}</strong><small>Paid out</small></article>
    </section>
    <div className="cp-terms">
      <article><p className="crm-eyebrow">YOUR RATE</p><h3>{terms.cp_pct ?? terms.default_pct}%</h3><p>{terms.cp_pct !== null ? "Special rate for you" : "Standard brokerage"} on the agreement value. Brokerage is processed once the client has paid 30%.</p></article>
      {running.map(offer => <article key={offer.id} className="is-offer"><p className="crm-eyebrow">{offer.starts_on > today ? "COMING OFFER" : "RUNNING OFFER"}</p><h3>{offer.name}</h3>
        <p>{new Date(offer.starts_on).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – {new Date(offer.ends_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
        <ul>{offer.slabs.map(slab => <li key={slab.min_bookings}><b>{slab.min_bookings}+ booking{slab.min_bookings === 1 ? "" : "s"}</b> · {slab.pct}%</li>)}</ul>{offer.notes && <p>{offer.notes}</p>}</article>)}
    </div>
    <section className="crm-inventory">
      <div className="crm-inventory-top"><div><h2>Bookings</h2><p>Brokerage by booking</p></div></div>
      {!lines.length ? <p className="cp-empty">No bookings yet.</p> : <div className="cp-table">
        <div className="cp-row cp-head cp-book-row"><span>Client</span><span>Unit</span><span>Value</span><span>Brokerage</span><span>Status</span></div>
        {lines.map(({ booking, line }) => <div key={booking.id} className="cp-row cp-book-row">
          <span className="cp-client"><strong>{booking.client_name}</strong><small>Booked {new Date(booking.booked_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</small></span>
          <span>{booking.unit_label ?? "—"}</span>
          <span>{formatLakh(booking.agreement_value)}<small>{Math.round(line.paidShare * 100)}% paid</small></span>
          <span><b>{formatRupees(line.amount)}</b><small>{line.pct}% · {line.basis}</small></span>
          <span><i className={`cp-state is-${line.state}`}>{BROKERAGE_STATE_LABELS[line.state]}</i></span>
        </div>)}
      </div>}
    </section>
  </>;
}

// Adding numbers --------------------------------------------------------------------

type Preview = UploadRow & { result: CheckResult };

function AddNumbers({ onDone }: { onDone: () => Promise<void> }) {
  const [mode, setMode] = useState<"file" | "paste" | "single">("file");
  const [text, setText] = useState("");
  const [single, setSingle] = useState({ name: "", phone: "", requirement: "", budget: "", notes: "" });
  const [preview, setPreview] = useState<Preview[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ added: number; duplicates: UploadRow[]; yours: number; invalid: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function check(rows: UploadRow[]) {
    setError(""); setResult(null);
    if (!rows.length) { setError("No mobile numbers found. Each client needs a 10-digit Indian mobile number."); return; }
    if (rows.length > 2000) { setError(`Found ${rows.length} numbers. Please upload at most 2000 at a time.`); return; }
    setBusy(true);
    const { data, error: checkError } = await supabase.rpc("crm_cp_check", { _phones: rows.map(row => row.phone) });
    setBusy(false);
    if (checkError) { setError(errorText(checkError)); return; }
    const map = new Map((data ?? []).map(item => [item.phone, item.result as CheckResult]));
    setPreview(rows.map(row => ({ ...row, result: map.get(row.phone) ?? "invalid" })));
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true); setError("");
    try { await check(await readUploadFile(file)); }
    catch (cause) { setError(errorText(cause)); setBusy(false); }
    if (fileRef.current) fileRef.current.value = "";
  }

  function addSingle(event: FormEvent) {
    event.preventDefault();
    const phone = cleanMobile(single.phone);
    if (!phone) { setError("Enter a valid 10-digit mobile number."); return; }
    void check([{ name: single.name.trim(), phone, ...(single.requirement ? { requirement: single.requirement } : {}), ...(single.budget.trim() ? { budget: single.budget.trim() } : {}), ...(single.notes.trim() ? { notes: single.notes.trim() } : {}) }]);
  }

  async function submit() {
    if (!preview) return;
    const rows = preview.filter(row => row.result === "new" || row.result === "duplicate");
    if (!rows.length) { setError("There is nothing new to add in this list."); return; }
    setBusy(true); setError("");
    const { data, error: submitError } = await supabase.rpc("crm_cp_submit", { _rows: rows.map(({ result: _result, ...row }) => row) });
    setBusy(false);
    if (submitError) { setError(errorText(submitError)); return; }
    const out = data ?? [];
    setResult({
      added: out.filter(row => row.result === "added").length,
      duplicates: out.filter(row => row.result === "duplicate").map(row => ({ name: row.name ?? "", phone: row.phone })),
      yours: out.filter(row => row.result === "already_yours").length,
      invalid: out.filter(row => row.result === "invalid").length,
    });
    setPreview(null); setText(""); setSingle({ name: "", phone: "", requirement: "", budget: "", notes: "" });
    await onDone();
  }

  const counts = preview ? (["new", "duplicate", "already_yours", "invalid"] as CheckResult[]).map(key => [key, preview.filter(row => row.result === key).length] as const) : [];

  return <div className="cp-add">
    {result && <section className="cp-result">
      <span className="svf-seal"><Check size={26} /></span>
      <div><h3>{result.added} new client{result.added === 1 ? "" : "s"} added and tagged to you for 45 days.</h3>
        <p>Our tele-calling team will call them. You can follow every call, visit and booking on your dashboard.</p>
        {result.duplicates.length > 0 && <div className="cp-dupes"><b>{result.duplicates.length} number{result.duplicates.length === 1 ? " is" : "s are"} already in our database.</b> They are not sent to our callers again, but you can still reach these clients personally, add your feedback and book their site visit from your dashboard.
          <ul>{result.duplicates.slice(0, 30).map(row => <li key={row.phone}>{row.name || "—"} · {formatPhone(row.phone)}</li>)}{result.duplicates.length > 30 && <li>and {result.duplicates.length - 30} more</li>}</ul></div>}
        {(result.yours > 0 || result.invalid > 0) && <p className="cp-muted">{result.yours ? `${result.yours} you had given before. ` : ""}{result.invalid ? `${result.invalid} not valid mobiles.` : ""}</p>}</div>
      <button className="crm-icon-button" onClick={() => setResult(null)} aria-label="Close"><X size={16} /></button>
    </section>}

    {!preview ? <section className="crm-inventory">
      <div className="crm-segmented cp-modes">
        <button className={mode === "file" ? "is-active" : ""} onClick={() => setMode("file")}><FileUp size={15} /> Upload file</button>
        <button className={mode === "paste" ? "is-active" : ""} onClick={() => setMode("paste")}><ClipboardList size={15} /> Paste a list</button>
        <button className={mode === "single" ? "is-active" : ""} onClick={() => setMode("single")}><UserPlus size={15} /> One client</button>
      </div>
      {mode === "file" && <label className={`cp-drop${busy ? " is-busy" : ""}`} onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void onFile(event.dataTransfer.files[0]); }}>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.pdf,.txt" onChange={event => void onFile(event.target.files?.[0])} hidden />
        {busy ? <LoaderCircle className="crm-spin" size={30} /> : <Upload size={30} />}
        <strong>Drop your file here or tap to choose</strong>
        <small>Excel, CSV, PDF or text. Names and mobile numbers are picked up automatically, in any column order. Scanned PDFs (photos) can't be read: paste those as text.</small>
      </label>}
      {mode === "paste" && <div className="cp-paste">
        <textarea value={text} onChange={event => setText(event.target.value)} rows={9} placeholder={"Paste names and numbers, one client per line. For example:\nRamesh Patil 98200 12345\nSunita Shah - +91 98765 43210"} />
        <button className="crm-primary-button" disabled={busy || !text.trim()} onClick={() => void check(rowsFromText(text))}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Search size={17} />} Check numbers</button>
      </div>}
      {mode === "single" && <form className="cp-single" onSubmit={addSingle}>
        <label>Client name<input value={single.name} onChange={event => setSingle({ ...single, name: event.target.value })} maxLength={100} placeholder="Full name" /></label>
        <label>Mobile<input value={single.phone} onChange={event => setSingle({ ...single, phone: event.target.value })} inputMode="tel" required placeholder="10-digit mobile" /></label>
        <label>Looking for<select value={single.requirement} onChange={event => setSingle({ ...single, requirement: event.target.value })}><option value="">Not sure</option><option>1 RK</option><option>1 BHK</option><option>2 BHK</option></select></label>
        <label>Budget<input value={single.budget} onChange={event => setSingle({ ...single, budget: event.target.value })} maxLength={60} placeholder="e.g. 45 L" /></label>
        <label className="crm-wide">Notes<input value={single.notes} onChange={event => setSingle({ ...single, notes: event.target.value })} maxLength={300} placeholder="Anything our team should know" /></label>
        <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Plus size={17} />} Check & add</button>
      </form>}
      {error && <p className="crm-form-error">{error}</p>}
    </section>
      : <section className="crm-inventory">
        <div className="crm-inventory-top"><div><h2>Check before adding</h2><p>{preview.length} number{preview.length === 1 ? "" : "s"} found. Remove any row you don't want.</p></div>
          <div className="crm-welcome-actions"><button className="crm-secondary-button" onClick={() => setPreview(null)} disabled={busy}>Back</button>
            <button className="crm-primary-button" onClick={() => void submit()} disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Check size={17} />} Add {preview.filter(row => row.result === "new").length} new</button></div></div>
        <div className="cp-counts">{counts.map(([key, count]) => <span key={key} className={`cp-check is-${key}`}>{CHECK_LABELS[key]} <b>{count}</b></span>)}</div>
        {counts.find(([key]) => key === "duplicate")![1] > 0 && <p className="cp-note-line">Numbers already with us are recorded under your name but not sent to our callers again. You can reach them personally and add feedback from your dashboard.</p>}
        <div className="cp-table cp-preview">
          <div className="cp-row cp-head"><span>Name</span><span>Mobile</span><span>Details</span><span>Check</span><span /></div>
          {preview.map(row => <div key={row.phone} className={`cp-row is-${row.result}`}>
            <span><input className="cp-inline" value={row.name} maxLength={100} placeholder="Name" onChange={event => setPreview(preview.map(item => item.phone === row.phone ? { ...item, name: event.target.value } : item))} /></span>
            <span>{formatPhone(row.phone)}</span>
            <span><small>{[row.requirement, row.budget, row.location, row.notes].filter(Boolean).join(" · ") || "—"}</small></span>
            <span><i className={`cp-check is-${row.result}`}>{CHECK_LABELS[row.result]}</i></span>
            <span className="cp-actions"><button className="crm-icon-button" title="Remove" onClick={() => setPreview(preview.filter(item => item.phone !== row.phone))}><Trash2 size={15} /></button></span>
          </div>)}
        </div>
        {error && <p className="crm-form-error">{error}</p>}
      </section>}
  </div>;
}

// Feedback and visit dialogs ----------------------------------------------------------

function FeedbackDialog({ row, onClose, onSaved }: { row: PartnerRow; onClose: () => void; onSaved: (text: string) => Promise<void> }) {
  const [temperature, setTemperature] = useState<string>(row.cp_temperature ?? "");
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState(row.cp_follow_up_at ? toLocalInput(new Date(row.cp_follow_up_at)) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!temperature && !note.trim()) { setError("Choose the client's interest or write a note."); return; }
    setBusy(true);
    const { error: saveError } = await supabase.rpc("crm_cp_feedback", { _row_id: row.row_id, _temperature: temperature || null, _note: note, _follow_up: followUp ? fromLocalInput(followUp) : null });
    setBusy(false);
    if (saveError) { setError(errorText(saveError)); return; }
    await onSaved(`Feedback saved for ${row.name || formatPhone(row.phone)}.`);
  }
  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <form className="crm-booking-modal cp-dialog" onSubmit={save}>
      <button type="button" className="crm-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
      <p className="crm-eyebrow">YOUR FEEDBACK</p><h2>{row.name || "Client"}</h2><p className="cp-muted">{formatPhone(row.phone)}</p>
      <div className="cp-choices">{CP_TEMPS.map(item => <button type="button" key={item.value} className={`cp-choice${temperature === item.value ? " is-active" : ""}`} onClick={() => setTemperature(item.value)}>{item.label}</button>)}</div>
      <label>What did the client say?<textarea value={note} onChange={event => setNote(event.target.value)} rows={3} maxLength={450} placeholder="e.g. Interested in 1 BHK, wants to visit on Sunday" /></label>
      <label>Your next follow-up <small>optional</small><input type="datetime-local" value={followUp} onChange={event => setFollowUp(event.target.value)} /></label>
      {error && <p className="crm-form-error">{error}</p>}
      <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Check size={17} />} Save feedback</button>
    </form>
  </div>;
}

function VisitDialog({ row, onClose, onSaved }: { row: PartnerRow; onClose: () => void; onSaved: (text: string) => Promise<void> }) {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(11, 0, 0, 0);
  const [when, setWhen] = useState(toLocalInput(tomorrow));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const { data, error: saveError } = await supabase.rpc("crm_cp_book_visit", { _row_id: row.row_id, _when: fromLocalInput(when) ?? "", _note: note });
    setBusy(false);
    if (saveError) { setError(errorText(saveError)); return; }
    setCode(data ?? "");
  }
  const message = `Your site visit at Skyline Central Maxima, Kalyanphata is booked for ${new Date(fromLocalInput(when) ?? Date.now()).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}. Please share visit code ${code} at the reception.`;
  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !code) onClose(); }}>
    {code ? <div className="crm-booking-modal cp-dialog cp-code-done">
      <span className="svf-seal"><Check size={28} /></span>
      <p className="crm-eyebrow">SITE VISIT BOOKED</p>
      <div className="cp-big-code">{code}</div>
      <p>Give this code to {row.name || "the client"}. When they share it at reception, the visit is tagged to you and their details are ready.</p>
      <div className="crm-modal-actions">
        <button className="crm-secondary-button" onClick={() => { void navigator.clipboard.writeText(message).then(() => setCopied(true)); }}><Copy size={16} /> {copied ? "Copied" : "Copy message"}</button>
        <a className="crm-secondary-button" href={`https://wa.me/91${row.phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">WhatsApp client</a>
        <button className="crm-primary-button" onClick={() => void onSaved(`Visit booked for ${row.name || formatPhone(row.phone)}. Code ${code}.`)}>Done</button>
      </div>
    </div>
      : <form className="crm-booking-modal cp-dialog" onSubmit={save}>
        <button type="button" className="crm-modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <p className="crm-eyebrow">BOOK A SITE VISIT</p><h2>{row.name || "Client"}</h2><p className="cp-muted">{formatPhone(row.phone)}</p>
        <label>Date and time<input type="datetime-local" value={when} min={toLocalInput(new Date())} onChange={event => setWhen(event.target.value)} required /></label>
        <label>Note for our team <small>optional</small><input value={note} onChange={event => setNote(event.target.value)} maxLength={300} placeholder="e.g. Coming with family, prefers 1 BHK" /></label>
        {error && <p className="crm-form-error">{error}</p>}
        <button className="crm-primary-button" disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <CalendarPlus size={17} />} Book visit & get code</button>
      </form>}
  </div>;
}

// The portal --------------------------------------------------------------------------

export function PartnerPortal({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [tab, setTab] = useState<PortalTab>("dashboard");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [rows, setRows] = useState<PartnerRow[]>([]);
  const [bookings, setBookings] = useState<PartnerBooking[]>([]);
  const [terms, setTerms] = useState<PartnerTerms>({ default_pct: 0, cp_pct: null, offers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [feedbackRow, setFeedbackRow] = useState<PartnerRow | null>(null);
  const [visitRow, setVisitRow] = useState<PartnerRow | null>(null);

  const load = useCallback(async () => {
    const [profileRes, rowsRes, bookingRes, termsRes] = await Promise.all([
      supabase.rpc("crm_cp_profile"), supabase.rpc("crm_cp_dashboard", {}), supabase.rpc("crm_cp_bookings", {}), supabase.rpc("crm_cp_terms", {}),
    ]);
    const failed = profileRes.error ?? rowsRes.error ?? bookingRes.error ?? termsRes.error;
    setError(failed ? errorText(failed) : profileRes.data?.length ? "" : "Your partner account is switched off. Please contact your Sourcing Manager.");
    setProfile(profileRes.data?.[0] ?? null);
    setRows(rowsRes.data ?? []);
    setBookings(bookingRes.data ?? []);
    setTerms(parseTerms(termsRes.data));
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!message) return; const timer = window.setTimeout(() => setMessage(""), 6000); return () => window.clearTimeout(timer); }, [message]);

  const stats = useMemo(() => ({
    given: rows.filter(row => row.kind !== "tagged").length,
    active: rows.filter(row => row.tag_state === "active" || row.tag_state === "permanent").length,
    called: rows.filter(row => (row.call_count ?? 0) > 0).length,
    interested: rows.filter(row => row.temperature === "hot" || row.temperature === "warm").length,
    visits: rows.filter(row => row.visit_code).length,
    duplicates: rows.filter(row => row.tag_state === "with_us").length,
  }), [rows]);

  async function saved(text: string) { setFeedbackRow(null); setVisitRow(null); setMessage(text); await load(); }

  const tabs: [PortalTab, string, typeof Gauge][] = [["dashboard", "My clients", Gauge], ["add", "Add numbers", Upload], ["brokerage", "Bookings & brokerage", IndianRupee]];

  return <main className="crm-app cp-portal">
    <header className="crm-header">
      <div className="crm-header-brand"><img src={IMG.skylineLogo} alt="Skyline" /><span><Handshake size={15} /> PARTNER PORTAL</span></div>
      <nav aria-label="Partner sections">{tabs.map(([key, text, Icon]) => <button key={key} className={tab === key ? "is-active" : ""} onClick={() => setTab(key)} title={text}><Icon size={17} /> <span>{text}</span></button>)}</nav>
      <div className="crm-header-actions"><button onClick={() => void onSignOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button></div>
    </header>
    <div className="crm-content">
      <section className="crm-welcome"><div><p className="crm-eyebrow">SKYLINE CENTRAL MAXIMA · CHANNEL PARTNER</p>
        <h1>Welcome, <em>{profile?.contact_name?.split(" ")[0] ?? "Partner"}.</em></h1>
        <p>{profile ? `${profile.firm_name}${profile.sourcing_manager ? ` · Your Sourcing Manager: ${profile.sourcing_manager}` : ""}` : "Your clients, visits and brokerage in one place."}</p></div>
        <div className="crm-welcome-actions"><button className="crm-icon-button" onClick={() => void load()} title="Refresh"><RefreshCw size={17} /></button>
          {tab !== "add" && <button className="crm-primary-button" onClick={() => setTab("add")}><Plus size={18} /> Add numbers</button>}</div></section>
      {error && <p className="crm-form-error">{error}</p>}
      {loading ? <p className="crm-loading"><LoaderCircle className="crm-spin" size={18} /> Loading…</p>
        : tab === "dashboard" ? <>
          <section className="crm-stats cp-stats">
            <article><span>Numbers given</span><strong>{stats.given}</strong><small>{stats.active} tagged to you now</small></article>
            <article><span>Called</span><strong>{stats.called}</strong><small>By our team</small></article>
            <article className="is-blocked"><span>Interested</span><strong>{stats.interested}</strong><small>Hot or warm</small></article>
            <article className="is-available"><span>Site visits</span><strong>{stats.visits}</strong><small>Booked with a code</small></article>
            <article className="is-booked"><span>Bookings</span><strong>{bookings.length}</strong><small>{formatLakh(bookings.reduce((sum, item) => sum + Number(item.agreement_value), 0))}</small></article>
          </section>
          {stats.duplicates > 0 && <p className="cp-note-line">{stats.duplicates} of your numbers were already in our database. Reach them yourself, add feedback with <MessageSquarePlus size={13} /> and book their visit with <CalendarPlus size={13} />.</p>}
          <PartnerNumbers rows={rows} onFeedback={setFeedbackRow} onBook={setVisitRow} />
          <p className="cp-rules">A client stays tagged to you for 45 days. Every feedback before the visit and every site visit restarts the 45 days. Once booked, the client stays yours.</p>
        </>
          : tab === "add" ? <AddNumbers onDone={load} />
            : <PartnerBrokerage bookings={bookings} terms={terms} />}
    </div>
    {feedbackRow && <FeedbackDialog row={feedbackRow} onClose={() => setFeedbackRow(null)} onSaved={saved} />}
    {visitRow && <VisitDialog row={visitRow} onClose={() => setVisitRow(null)} onSaved={saved} />}
    {message && <p className="crm-toast crm-floating-toast">{message}</p>}
  </main>;
}
