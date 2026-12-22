import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BadgeCheck, CalendarPlus, Check, ClipboardList, Copy, FileUp, Gauge, Handshake, IndianRupee, LoaderCircle, LogOut, MessageSquarePlus, Plus, RefreshCw, Search, Trash2, Upload, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { IMG } from "@/deck/data";
import type { Database, Json } from "@/integrations/supabase/types";
import { StageBadge, TempBadge } from "./LeadBadges";
import { OUTCOME_LABELS, VISIT_STATUS_LABELS, formatPhone, fromLocalInput, label, relativeDay, toLocalInput } from "./leads";
import {
  BROKERAGE_STATE_LABELS, CHECK_LABELS, ISSUE_LABELS, TAG_STATE_LABELS, brokerageFor, cleanMobile, dedupeRows, formatLakh, formatRupees, parseSlabs, linesFromPieces, rowsFromTable, rowsFromText, parseIssues, tagDaysLeft, uploadIssues, wrongNumberReason,
  type CheckResult, type OfferSlab, type UploadIssue, type UploadRow,
} from "./partners";
import { AlertBell, HotBanner, usePartnerAlerts } from "./AlertBell";
import "./crm.css";
import "./skin.css";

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
    lines.push(...linesFromPieces(content.items.flatMap(item => "str" in item && item.str.trim() ? [{ x: Number(item.transform[4]), y: Number(item.transform[5]), width: item.width, text: item.str }] : [])));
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
      (!query || row.name?.toLowerCase().includes(query) || row.remark?.toLowerCase().includes(query) || row.requirement?.toLowerCase().includes(query) || (digits.length >= 3 && row.phone.includes(digits))));
  }, [rows, filter, search]);
  const filters: [RowFilter, string][] = [["all", "All"], ["active", "Tagged to you"], ["with_us", "Already with us"], ["follow", "Follow-ups"], ["visits", "Site visits"], ["booked", "Booked"], ["expired", "Tag ended"]];

  return <section className="crm-inventory cp-numbers">
    <div className="crm-filters cp-filters">
      <div className="crm-segmented cp-chips">{filters.map(([key, text]) => <button key={key} className={filter === key ? "is-active" : ""} onClick={() => setFilter(key)}>{text} <b>{counts[key]}</b></button>)}</div>
      <label className="crm-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, number or remark" /></label>
    </div>
    {!shown.length ? <p className="cp-empty">{rows.length ? "No numbers match this filter." : "No numbers yet. Add your first list from Add numbers."}</p>
      : <div className="cp-table">
        <div className="cp-row cp-head cp-num-row"><span>Client</span><span>Need &amp; remark</span><span>Our team</span><span>Site visit</span><span>Your feedback</span><span /></div>
        {shown.map(row => {
          const days = tagDaysLeft(row.tag_until);
          const ours = row.tag_state === "active" || row.tag_state === "permanent";
          return <div key={row.row_id} className={`cp-row cp-num-row is-${row.tag_state}`}>
            <span className="cp-client"><strong>{row.name || "—"}</strong><small>{formatPhone(row.phone)}</small>
              <i className={`cp-tag is-${row.tag_state}`}>{TAG_STATE_LABELS[row.tag_state] ?? row.tag_state}{row.tag_state === "active" && days !== null && Number.isFinite(days) ? ` · ${days} day${days === 1 ? "" : "s"} left` : ""}</i></span>
            <span className="cp-need">{(row.requirement || row.budget || row.location) && <b>{[row.requirement, row.budget, row.location].filter(Boolean).join(" · ")}</b>}{row.remark && <small>{row.remark}</small>}{!row.requirement && !row.budget && !row.location && !row.remark && <small>—</small>}</span>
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

type Preview = UploadRow & { id: number; result: CheckResult };
type UploadReport = { source: string; found: number; added: number; duplicates: number; already_yours: number; wrong: number; repeated: number; issues: UploadIssue[] };

/** Counts and the list of every number that was not simply added. */
function ReportDetails({ report }: { report: UploadReport }) {
  const [copied, setCopied] = useState(false);
  const counts: [string, number, string][] = [
    ["In your list", report.found, ""], ["Added", report.added, "is-new"], ["Duplicate, already with us", report.duplicates, "is-duplicate"],
    ["Wrong numbers", report.wrong, "is-invalid"], ["Already given by you", report.already_yours, "is-already_yours"], ["Repeated in your list", report.repeated, "is-already_yours"],
  ];
  const listText = report.issues.map(issue => `${issue.name || "No name"} - ${issue.phone} - ${ISSUE_LABELS[issue.kind]}${issue.detail ? ` (${issue.detail})` : ""}`).join("\n");
  return <div className="cp-report">
    <div className="cp-counts">{counts.map(([text, count, tone]) => <span key={text} className={`cp-check ${count ? tone : ""}`}>{text} <b>{count}</b></span>)}</div>
    {report.issues.length > 0 && <>
      <div className="cp-table">
        <div className="cp-row cp-head cp-issue-row"><span>Name</span><span>Number</span><span>Issue</span></div>
        {report.issues.slice(0, 200).map((issue, index) => <div key={index} className="cp-row cp-issue-row"><span>{issue.name || "—"}</span><span>{formatPhone(issue.phone)}</span>
          <span><i className={`cp-check is-${issue.kind === "repeated" ? "already_yours" : issue.kind}`}>{ISSUE_LABELS[issue.kind]}</i>{issue.detail && <small>{issue.detail}</small>}</span></div>)}
      </div>
      <button className="crm-secondary-button" onClick={() => { void navigator.clipboard.writeText(listText).then(() => setCopied(true)); }}><Copy size={15} /> {copied ? "Copied" : "Copy this list"}</button>
    </>}
  </div>;
}

/** Past uploads with their reports, for the partner and the staff who manage them. */
export function UploadHistory({ partnerId, refreshKey = 0 }: { partnerId?: string; refreshKey?: number }) {
  const [log, setLog] = useState<(UploadReport & { id: string; at: string })[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void supabase.rpc("crm_cp_upload_log", partnerId ? { _cp_id: partnerId } : {}).then(({ data, error: loadError }) => {
      if (!active) return;
      setError(loadError ? errorText(loadError) : "");
      setLog((data ?? []).map(row => ({ ...row, id: row.upload_id, at: row.uploaded_at, issues: parseIssues(row.issues) })));
    });
    return () => { active = false; };
  }, [partnerId, refreshKey]);
  if (!log.length && !error) return null;
  return <section className="crm-inventory cp-history">
    <div className="crm-inventory-top"><div><h2>Past uploads</h2><p>What was added and what had a problem</p></div></div>
    {error && <p className="crm-form-error">{error}</p>}
    {log.map(item => <div key={item.id} className="cp-upload">
      <button onClick={() => setOpen(open === item.id ? null : item.id)} aria-expanded={open === item.id}><strong>{item.source}</strong><small>{relativeDay(item.at)}</small>
        <span>{item.found} in list · {item.added} added{item.duplicates ? ` · ${item.duplicates} duplicate` : ""}{item.wrong ? ` · ${item.wrong} wrong` : ""}{item.already_yours ? ` · ${item.already_yours} given before` : ""}{item.repeated ? ` · ${item.repeated} repeated` : ""}</span></button>
      {open === item.id && <ReportDetails report={item} />}
    </div>)}
  </section>;
}

function AddNumbers({ onDone }: { onDone: () => Promise<void> }) {
  const [mode, setMode] = useState<"file" | "paste" | "single">("file");
  const [text, setText] = useState("");
  const [single, setSingle] = useState({ name: "", phone: "", requirement: "", budget: "", notes: "" });
  const [preview, setPreview] = useState<Preview[] | null>(null);
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<UploadReport | null>(null);
  const [historyKey, setHistoryKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  async function check(rows: UploadRow[], from: string) {
    setError(""); setResult(null);
    if (!rows.length) { setError("No mobile numbers found. Each client needs a 10-digit Indian mobile number."); return; }
    if (rows.length > 2000) { setError(`Found ${rows.length} numbers. Please upload at most 2000 at a time.`); return; }
    setBusy(true);
    const { data, error: checkError } = await supabase.rpc("crm_cp_check", { _phones: rows.map(row => row.phone) });
    setBusy(false);
    if (checkError) { setError(errorText(checkError)); return; }
    const map = new Map((data ?? []).map(item => [item.phone, item.result as CheckResult]));
    setSource(from);
    setPreview(rows.map((row, id) => ({ ...row, id, result: cleanMobile(row.phone) ? map.get(row.phone) ?? "invalid" : "invalid" })));
  }

  /** The partner corrected a wrong number in the preview. */
  async function correct(id: number, typed: string) {
    if (!preview) return;
    const phone = cleanMobile(typed);
    if (!phone) { setPreview(preview.map(row => row.id === id ? { ...row, phone: typed.replace(/\D/g, "").slice(0, 15) } : row)); return; }
    if (preview.some(row => row.id !== id && row.phone === phone)) { setError(`${formatPhone(phone)} is already in this list.`); return; }
    setBusy(true); setError("");
    const { data, error: checkError } = await supabase.rpc("crm_cp_check", { _phones: [phone] });
    setBusy(false);
    if (checkError) { setError(errorText(checkError)); return; }
    setPreview(rows => rows?.map(row => row.id === id ? { ...row, phone, result: (data?.[0]?.result as CheckResult | undefined) ?? "invalid" } : row) ?? null);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true); setError("");
    try { await check(await readUploadFile(file), file.name); }
    catch (cause) { setError(errorText(cause)); setBusy(false); }
    if (fileRef.current) fileRef.current.value = "";
  }

  function addSingle(event: FormEvent) {
    event.preventDefault();
    const phone = cleanMobile(single.phone);
    if (!phone) { setError("Enter a valid 10-digit mobile number."); return; }
    void check([{ name: single.name.trim(), phone, ...(single.requirement ? { requirement: single.requirement } : {}), ...(single.budget.trim() ? { budget: single.budget.trim() } : {}), ...(single.notes.trim() ? { notes: single.notes.trim() } : {}) }], "One client");
  }

  async function submit() {
    if (!preview) return;
    const rows = preview.filter(row => row.result === "new" || row.result === "duplicate");
    setBusy(true); setError("");
    // Numbers that are wrong or already given are not sent, but stay in the report.
    const { data, error: submitError } = rows.length
      ? await supabase.rpc("crm_cp_submit", { _rows: rows.map(({ id: _id, result: _result, repeats: _repeats, ...row }) => row) })
      : { data: [], error: null };
    if (submitError) { setBusy(false); setError(errorText(submitError)); return; }
    const saved = new Map((data ?? []).map(row => [row.phone, row.result as CheckResult | "added"]));
    const final = preview.map(row => ({ ...row, result: saved.get(row.phone) ?? row.result }));
    const count = (kind: CheckResult | "added") => final.filter(row => row.result === kind).length;
    const repeated = final.reduce((sum, row) => sum + (row.repeats ?? 0), 0);
    const report: UploadReport = { source, found: final.length + repeated, added: count("added"), duplicates: count("duplicate"), already_yours: count("already_yours"), wrong: count("invalid"), repeated, issues: uploadIssues(final) };
    const { error: logError } = await supabase.rpc("crm_cp_log_upload", { _report: { ...report, issues: report.issues.slice(0, 500) } as unknown as Json });
    setBusy(false);
    setResult(report);
    if (logError) setError("Your numbers are saved, but this report could not be kept in Past uploads.");
    setHistoryKey(key => key + 1);
    setPreview(null); setText(""); setSingle({ name: "", phone: "", requirement: "", budget: "", notes: "" });
    await onDone();
  }

  const counts = preview ? (["new", "duplicate", "already_yours", "invalid"] as CheckResult[]).map(key => [key, preview.filter(row => row.result === key).length] as const) : [];

  return <div className="cp-add">
    {result && <section className="cp-result">
      <span className="svf-seal"><Check size={26} /></span>
      <div><h3>{result.found} in your list: {result.added} added{result.found - result.added > 0 ? `, ${result.found - result.added} not added` : ""}.</h3>
        {result.added > 0 && <p>Added clients are tagged to you for 45 days. Our tele-calling team will call them, and you can follow every call on your dashboard.</p>}
        {result.duplicates > 0 && <p><b>Duplicates</b> are not sent to our callers again. You can still reach these clients personally, add your feedback and book their site visit from your dashboard.</p>}
        {result.wrong > 0 && <p><b>Wrong numbers</b> were not saved as clients. Ask your client for the right number and add it again.</p>}
        <ReportDetails report={result} /></div>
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
        <button className="crm-primary-button" disabled={busy || !text.trim()} onClick={() => void check(rowsFromText(text), "Pasted list")}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Search size={17} />} Check numbers</button>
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
        <div className="crm-inventory-top"><div><h2>Check before adding</h2><p>{preview.length} number{preview.length === 1 ? "" : "s"} found. Remove any row you don't want.{preview.some(row => row.result === "invalid") ? " Type the right number in any row marked wrong, or it will not be added." : ""}</p></div>
          <div className="crm-welcome-actions"><button className="crm-secondary-button" onClick={() => setPreview(null)} disabled={busy}>Back</button>
            <button className="crm-primary-button" onClick={() => void submit()} disabled={busy}>{busy ? <LoaderCircle className="crm-spin" size={17} /> : <Check size={17} />} {preview.some(row => row.result === "new") ? `Add ${preview.filter(row => row.result === "new").length} new` : "Finish"}</button></div></div>
        <div className="cp-counts">{counts.map(([key, count]) => <span key={key} className={`cp-check is-${key}`}>{CHECK_LABELS[key]} <b>{count}</b></span>)}</div>
        {preview.some(row => row.repeats) && <p className="cp-note-line">{preview.reduce((sum, row) => sum + (row.repeats ?? 0), 0)} repeated in your list. Each number is counted once.</p>}
        {counts.find(([key]) => key === "duplicate")![1] > 0 && <p className="cp-note-line">Numbers already with us are recorded under your name but not sent to our callers again. You can reach them personally and add feedback from your dashboard.</p>}
        <div className="cp-table cp-preview">
          <div className="cp-row cp-head"><span>Name</span><span>Mobile</span><span>Details</span><span>Check</span><span /></div>
          {preview.map(row => <div key={row.id} className={`cp-row is-${row.result}`}>
            <span><input className="cp-inline" value={row.name} maxLength={100} placeholder="Name" onChange={event => setPreview(preview.map(item => item.id === row.id ? { ...item, name: event.target.value } : item))} /></span>
            <span>{row.result === "invalid" ? <input className="cp-inline" defaultValue={row.phone} inputMode="tel" maxLength={16} disabled={busy} aria-label={`Correct mobile for ${row.name || "this client"}`} onBlur={event => { if (event.target.value.replace(/\D/g, "") !== row.phone) void correct(row.id, event.target.value); }} onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} /> : formatPhone(row.phone)}</span>
            <span><small>{[row.requirement, row.budget, row.location, row.notes].filter(Boolean).join(" · ") || "—"}</small></span>
            <span><i className={`cp-check is-${row.result}`}>{CHECK_LABELS[row.result]}</i>{row.result === "invalid" && <small>{wrongNumberReason(row.phone)}</small>}</span>
            <span className="cp-actions"><button className="crm-icon-button" title="Remove" onClick={() => setPreview(preview.filter(item => item.id !== row.id))}><Trash2 size={15} /></button></span>
          </div>)}
        </div>
        {error && <p className="crm-form-error">{error}</p>}
      </section>}
    {!preview && <UploadHistory refreshKey={historyKey} />}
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
  const partnerAlerts = usePartnerAlerts(true);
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
      <div className="crm-header-actions"><AlertBell state={partnerAlerts} /><button onClick={() => void onSignOut()} title="Sign out"><LogOut size={18} /><span>Sign out</span></button></div>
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
          <HotBanner state={partnerAlerts} />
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
