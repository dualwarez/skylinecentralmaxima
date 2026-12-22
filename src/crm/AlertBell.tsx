import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Bell, Flame, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { relativeDay } from "./leads";

export type PartnerAlert = Database["public"]["Functions"]["crm_my_alerts"]["Returns"][number];

/** Hot client and booking alerts for a partner or Sourcing Manager. */
export function usePartnerAlerts(enabled: boolean) {
  const [alerts, setAlerts] = useState<PartnerAlert[]>([]);
  const load = useCallback(async () => {
    const { data } = await supabase.rpc("crm_my_alerts");
    if (data) setAlerts(data);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    void load();
    const check = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [enabled, load]);
  const markRead = useCallback(async () => {
    setAlerts(current => current.map(item => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
    await supabase.rpc("crm_read_alerts");
  }, []);
  return { alerts, unread: alerts.filter(item => !item.read_at), markRead };
}

export function AlertBell({ state, onOpen }: { state: ReturnType<typeof usePartnerAlerts>; onOpen?: (leadId: string) => void }) {
  const [open, setOpen] = useState(false);
  const { alerts, unread, markRead } = state;
  function close() { setOpen(false); if (unread.length) void markRead(); }
  return <div className="bell">
    <button className="bell-button" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-label={`Alerts${unread.length ? `, ${unread.length} new` : ""}`}><Bell size={19} />{unread.length > 0 && <b>{unread.length}</b>}</button>
    {open && <><button className="bell-shade" aria-label="Close alerts" onClick={close} /><div className="bell-panel" role="dialog" aria-label="Alerts">
      <header><h3>Alerts</h3><button className="crm-icon-button" onClick={close} aria-label="Close"><X size={16} /></button></header>
      {!alerts.length ? <p>When a client turns hot or books, you will see it here.</p>
        : <ul>{alerts.map(item => <li key={item.alert_id} className={`is-${item.kind}${item.read_at ? "" : " is-unread"}`}>
          {item.kind === "hot" ? <Flame size={18} /> : <BadgeCheck size={18} />}
          <div><strong>{item.title}</strong><small>{item.body}</small><time>{relativeDay(item.created_at)}</time></div>
          {onOpen && item.lead_id && <button className="crm-link-button" onClick={() => { close(); onOpen(item.lead_id!); }}>Open</button>}</li>)}</ul>}
    </div></>}
  </div>;
}

/** Unread good news, shown large on the home screen until dismissed. */
export function HotBanner({ state, onOpen }: { state: ReturnType<typeof usePartnerAlerts>; onOpen?: (leadId: string) => void }) {
  const [first, ...rest] = state.unread;
  if (!first) return null;
  return <section className={`hot-banner is-${first.kind}`} role="status">{first.kind === "hot" ? <Flame size={26} /> : <BadgeCheck size={26} />}
    <div><h2>{first.title}</h2><p>{first.body}{rest.length ? ` And ${rest.length} more in your alerts.` : ""}</p></div>
    {onOpen && first.lead_id && <button className="hot-open" onClick={() => onOpen(first.lead_id!)}>Open client</button>}
    <button className="hot-close" onClick={() => void state.markRead()} aria-label="Dismiss"><X size={18} /></button></section>;
}
