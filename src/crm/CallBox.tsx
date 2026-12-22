import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle, Lock, Phone, PhoneCall } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import ClickSpark from "@/components/reactbits/ClickSpark";
import { openDialer } from "./dialer";
import { errorText } from "./utils";
import {
  CALL_STATUSES, LOST_REASONS, callProblem, fromLocalInput, maskPhone, nextCallTime, relativeDay, toLocalInput,
  type ActiveCall, type CallStatus, type Lead,
} from "./leads";

type Props = {
  lead: Lead;
  activeCall: ActiveCall | null;
  /** Set when another client's feedback is still missing. */
  otherName: string | null;
  onDialled: () => Promise<void> | void;
  onSaved: (message: string) => Promise<void> | void;
};
type Values = { status: CallStatus | ""; followUp: string; visitAt: string; reason: string; remark: string };

const EMPTY: Values = { status: "", followUp: "", visitAt: "", reason: "", remark: "" };

function quickTimes(now = new Date()) {
  const at = (days: number, hour: number) => { const date = new Date(now); date.setDate(date.getDate() + days); date.setHours(hour, 0, 0, 0); return date; };
  return [
    ["In 1 hour", new Date(now.getTime() + 3_600_000)], ["Today 6 pm", at(0, 18)], ["Tomorrow 11 am", at(1, 11)], ["Tomorrow 5 pm", at(1, 17)], ["In 3 days", at(3, 11)], ["Next week", at(7, 11)],
  ].filter((item): item is [string, Date] => (item[1] as Date).getTime() > now.getTime() + 60_000);
}

/** Calls one client through the phone's dialer, then asks for feedback before anything else can be dialled. */
export function CallBox({ lead, activeCall, otherName, onDialled, onSaved }: Props) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = activeCall?.lead_id === lead.id;
  const { status } = values;
  const needsTime = status !== "" && status !== "lost" && status !== "invalid" && status !== "visit";
  const quick = status === "visit" ? quickTimes().filter(([text]) => text !== "In 1 hour") : quickTimes();

  async function dial() {
    setBusy(true);
    setError("");
    const { data, error: dialError } = await supabase.rpc("crm_dial", { _lead_id: lead.id });
    setBusy(false);
    const phone = (data as { phone?: string } | null)?.phone;
    if (dialError || !phone) { setError(errorText(dialError, "Could not open the dialer. Please try again.")); return; }
    // The number goes straight to the dialer and is never put on the page.
    openDialer(phone);
    await onDialled();
  }

  function pick(next: CallStatus) {
    const suggested = nextCallTime(next);
    setError("");
    setValues(current => ({ ...current, status: next, followUp: suggested ? toLocalInput(suggested) : "" }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const problem = callProblem(values);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    const { data, error: saveError } = await supabase.rpc("crm_finish_call", {
      _status: status, _remark: values.remark, _reason: values.reason || null,
      _follow_up: needsTime ? fromLocalInput(values.followUp) : null, _visit_at: status === "visit" ? fromLocalInput(values.visitAt) : null,
    });
    setBusy(false);
    if (saveError) { setError(errorText(saveError)); return; }
    const saved = (data ?? {}) as { visit_code?: string | null; next?: string | null };
    setValues(EMPTY);
    await onSaved(status === "visit" ? `Site visit fixed for ${lead.name}.${saved.visit_code ? ` Visit code ${saved.visit_code}: share it with the client.` : ""}`
      : status === "lost" || status === "invalid" ? `${lead.name} closed. Removed from your calls.`
      : `Saved. ${lead.name}: next call ${relativeDay(saved.next ?? null)}.`);
  }

  if (otherName && !open) return <p className="call-locked"><Lock size={18} /><span>Save how the call with <b>{otherName}</b> went first. Then you can call {lead.name}.</span></p>;

  return <div className="call-box">
    <div className="call-number"><span aria-label={`Number ending ${maskPhone(lead.phone).slice(-4)}`}>{maskPhone(lead.phone)}</span>
      <button type="button" className={open ? "call-again" : "call-now"} onClick={() => void dial()} disabled={busy}>
        {busy && !open ? <LoaderCircle className="crm-spin" size={20} /> : <Phone size={20} />} {open ? "Call again" : "Call now"}</button></div>
    {!open ? <>
      <p className="call-hint">Opens your phone's dialer. After the call, come back here and save how it went.</p>
      {error && <p className="crm-form-error" role="alert">{error}</p>}
    </> : <form className="call-form" onSubmit={event => void save(event)} noValidate>
      <p className="call-hint is-open"><PhoneCall size={16} /> How did the call go? The next number opens after you save.</p>
      <div className="call-statuses" role="radiogroup" aria-label="Call result">
        {CALL_STATUSES.map(item => <button key={item.value} type="button" role="radio" aria-checked={status === item.value} className={`call-status is-${item.value}`} onClick={() => pick(item.value)}><b>{item.label}</b><small>{item.hint}</small></button>)}
      </div>
      {(needsTime || status === "visit") && <div className="call-when">
        <label>{status === "visit" ? "Visit date and time" : status === "follow_up" ? "Follow-up date and time" : "Call again on"} <i>required</i>
          <input type="datetime-local" required min={toLocalInput(new Date())} value={status === "visit" ? values.visitAt : values.followUp} onChange={event => { setError(""); setValues({ ...values, [status === "visit" ? "visitAt" : "followUp"]: event.target.value }); }} /></label>
        <div className="call-quick">{quick.map(([text, date]) => <button key={text} type="button" onClick={() => { setError(""); setValues({ ...values, [status === "visit" ? "visitAt" : "followUp"]: toLocalInput(date) }); }}>{text}</button>)}</div>
      </div>}
      {status === "lost" && <label className="call-field">Why was the client lost? <i>required</i><select value={values.reason} onChange={event => { setError(""); setValues({ ...values, reason: event.target.value }); }}><option value="">Choose a reason</option>{LOST_REASONS.map(reason => <option key={reason}>{reason}</option>)}</select></label>}
      {status && <label className="call-field">Remark <small>optional</small><textarea rows={2} maxLength={1000} value={values.remark} onChange={event => setValues({ ...values, remark: event.target.value })} placeholder="Budget, family, questions asked…" /></label>}
      {error && <p className="crm-form-error" role="alert">{error}</p>}
      <ClickSpark sparkColor={["#b58a45", "#7a2338"]} sparkRadius={34} className="call-save-wrap"><button className="call-save" disabled={busy || !status}>{busy ? <LoaderCircle className="crm-spin" size={18} /> : null} Save feedback <ArrowRight size={18} /></button></ClickSpark>
    </form>}
  </div>;
}
