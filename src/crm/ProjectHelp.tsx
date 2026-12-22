import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { LoaderCircle, Pencil, Plus, Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { FAQ_TOPICS, indexFaqs, mergeFaqs, searchFaqs, type Faq, type FaqStatus, type SavedFaq } from "./faq";
import { isManagerRole, type CrmRole } from "./utils";

const STATUS_TEXT: Record<FaqStatus, string> = { on_file: "", indicative: "Indicative, can change", general: "General guide", ask: "Not confirmed yet" };
const POPULAR = ["price-all", "where", "possession", "sizes", "amenities", "loan", "station", "rera"];
type Draft = { key: string | null; id: string | null; topic: string; question: string; answer: string; keywords: string };

function Answer({ faq, open, onEdit }: { faq: Faq; open: boolean; onEdit?: (() => void) | undefined }) {
  return <details className={`faq is-${faq.status}`} open={open}>
    <summary>{faq.question}{STATUS_TEXT[faq.status] && <small>{STATUS_TEXT[faq.status]}</small>}</summary>
    <p>{faq.answer.split(/(https?:\/\/\S+)/).map((part, index) => part.startsWith("http") ? <a key={index} href={part} target="_blank" rel="noreferrer">Open map</a> : part)}</p>
    {onEdit && <button type="button" className="crm-link-button" onClick={onEdit}><Pencil size={13} /> {faq.status === "ask" ? "Add the real answer" : "Change answer"}</button>}
  </details>;
}

/** Project answers for whoever is on the phone. The search always shows its closest guess. */
export function ProjectHelp({ role, compact = false }: { role: CrmRole | null; compact?: boolean }) {
  const canEdit = isManagerRole(role) && !compact;
  const [saved, setSaved] = useState<SavedFaq[]>([]);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<string>("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    // Built-in answers still work if this fails, so a caller is never left without help.
    const { data } = await supabase.from("crm_faqs").select("id, key, topic, question, answer, keywords").order("created_at", { ascending: false }).limit(500);
    if (data) setSaved(data);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const faqs = useMemo(() => mergeFaqs(saved), [saved]);
  const index = useMemo(() => indexFaqs(faqs), [faqs]);
  const found = useMemo(() => searchFaqs(index, query), [index, query]);
  const searching = query.trim().length > 0;
  const missing = faqs.filter(faq => faq.status === "ask");
  const listed = topic === "missing" ? missing : topic === "all" ? POPULAR.flatMap(key => faqs.find(faq => faq.key === key) ?? []) : faqs.filter(faq => faq.topic === topic);

  function edit(faq: Faq) {
    const own = saved.find(item => faq.key === `own-${item.id}` || item.key === faq.key);
    setError("");
    setDraft({ key: faq.key.startsWith("own-") ? null : faq.key, id: own?.id ?? null, topic: faq.topic, question: faq.question, answer: faq.status === "ask" ? "" : faq.answer, keywords: own?.keywords ?? "" });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    const row = { key: draft.key, topic: draft.topic, question: draft.question.trim(), answer: draft.answer.trim(), keywords: draft.keywords.trim() };
    const { error: saveError } = draft.id ? await supabase.from("crm_faqs").update(row).eq("id", draft.id) : await supabase.from("crm_faqs").insert(row);
    setBusy(false);
    if (saveError) { setError(saveError.message); return; }
    setDraft(null);
    await load();
  }
  async function remove() {
    if (!draft?.id || !window.confirm(draft.key ? "Go back to the original answer?" : "Delete this question?")) return;
    setBusy(true);
    const { error: removeError } = await supabase.from("crm_faqs").delete().eq("id", draft.id);
    setBusy(false);
    if (removeError) { setError(removeError.message); return; }
    setDraft(null);
    await load();
  }

  const body = <>
    <label className="faq-search"><Search size={20} /><input autoFocus={compact} value={query} onChange={event => setQuery(event.target.value)} placeholder="Type anything: price, station, loan…" aria-label="Search project help" autoComplete="off" />
      {searching && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><X size={18} /></button>}</label>
    {searching ? <div className="faq-list" aria-live="polite">
      {!found.sure && <p className="faq-guess">No exact match. These are the closest guesses.</p>}
      {found.results.map((faq, position) => <Answer key={`${faq.key}-${position === 0}`} faq={faq} open={position === 0} onEdit={canEdit ? () => edit(faq) : undefined} />)}
    </div> : <>
      <div className="faq-topics">{[["all", "Most asked"], ...FAQ_TOPICS.map(item => [item, item]), ...(canEdit && missing.length ? [["missing", `Needs an answer (${missing.length})`]] : [])].map(([key, text]) => <button key={key} type="button" className={topic === key ? "is-active" : ""} onClick={() => setTopic(key!)}>{text}</button>)}</div>
      <div className="faq-list">{listed.map(faq => <Answer key={faq.key} faq={faq} open={false} onEdit={canEdit ? () => edit(faq) : undefined} />)}</div>
    </>}
  </>;
  if (compact) return body;

  return <div className="crm-content faq-page">
    <section className="crm-welcome"><div><h1>Project help</h1><p>Search in English or Hindi words. Spelling mistakes are fine.</p></div>
      {canEdit && <button className="crm-primary-button" onClick={() => { setError(""); setDraft({ key: null, id: null, topic: FAQ_TOPICS[0], question: "", answer: "", keywords: "" }); }}><Plus size={18} /> Add question</button>}</section>
    {body}
    {draft && <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) setDraft(null); }}>
      <form className="crm-booking-modal faq-editor" role="dialog" aria-modal="true" aria-label="Edit answer" onSubmit={event => void save(event)}>
        <button type="button" className="crm-modal-close" onClick={() => setDraft(null)} aria-label="Close"><X /></button>
        <h2>{draft.id || draft.key ? "Change answer" : "Add question"}</h2>
        <label>Question<input required maxLength={200} value={draft.question} onChange={event => setDraft({ ...draft, question: event.target.value })} /></label>
        {!draft.key && <label>Topic<select value={draft.topic} onChange={event => setDraft({ ...draft, topic: event.target.value })}>{FAQ_TOPICS.map(item => <option key={item}>{item}</option>)}</select></label>}
        <label>Answer<textarea required rows={6} maxLength={2000} value={draft.answer} onChange={event => setDraft({ ...draft, answer: event.target.value })} /></label>
        <label>Other words people may search<input maxLength={300} value={draft.keywords} onChange={event => setDraft({ ...draft, keywords: event.target.value })} placeholder="Optional" /></label>
        {error && <p className="crm-form-error" role="alert">{error}</p>}
        <button className="crm-primary-button" disabled={busy}>{busy && <LoaderCircle className="crm-spin" size={17} />} Save answer</button>
        {draft.id && <button type="button" className="crm-link-button" disabled={busy} onClick={() => void remove()}>{draft.key ? "Go back to the original answer" : "Delete this question"}</button>}
      </form></div>}
  </div>;
}

/** The same help over the calling screen, so an unfinished feedback form is not lost. */
export function HelpSheet({ role, onClose }: { role: CrmRole | null; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className="crm-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="crm-booking-modal faq-sheet" role="dialog" aria-modal="true" aria-label="Project help">
      <button type="button" className="crm-modal-close" onClick={onClose} aria-label="Close"><X /></button>
      <h2>Project help</h2><ProjectHelp role={role} compact /></div></div>;
}
