import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { callQueue, type Lead } from "./leads";

const TICK_MS = 20_000;
const canNotify = () => typeof window !== "undefined" && "Notification" in window;

/** Watches the clock and speaks up the moment a promised follow-up is due. Works while the CRM is open. */
export function useFollowUpAlerts(leads: Lead[], enabled: boolean) {
  const [now, setNow] = useState(() => new Date());
  const [permission, setPermission] = useState<string>("denied");
  const [ringing, setRinging] = useState<Lead | null>(null);
  const known = useRef<Set<string> | null>(null);
  useEffect(() => { if (canNotify()) setPermission(Notification.permission); }, []);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [enabled]);
  const due = useMemo(() => enabled ? callQueue(leads, now).due : [], [leads, now, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const keys = due.map(lead => `${lead.id}|${lead.next_follow_up_at}`);
    const before = known.current;
    known.current = new Set([...(before ?? []), ...keys]);
    // Follow-ups already late when the page opens are shown on screen, not rung.
    const fresh = before ? due.find(lead => !before.has(`${lead.id}|${lead.next_follow_up_at}`)) : undefined;
    if (!fresh) return;
    setRinging(fresh);
    navigator.vibrate?.([200, 100, 200]);
    if (canNotify() && Notification.permission === "granted") {
      // Some phone browsers only allow notifications from an installed app.
      try { new Notification(`Call ${fresh.name} now`, { body: "The follow-up you promised is due.", tag: fresh.id }); } catch { /* the banner is still shown */ }
    }
  }, [due, enabled]);
  useEffect(() => {
    if (!enabled) return;
    const plain = document.title.replace(/^\(\d+\) /, "");
    document.title = due.length ? `(${due.length}) ${plain}` : plain;
    return () => { document.title = plain; };
  }, [due.length, enabled]);

  const ask = useCallback(() => { if (canNotify()) void Notification.requestPermission().then(setPermission); }, []);
  const dismiss = useCallback(() => setRinging(null), []);
  // The banner goes away once that client has been called.
  const stillDue = ringing && due.some(lead => lead.id === ringing.id) ? ringing : null;
  return { now, due, ringing: stillDue, dismiss, ask, canAsk: enabled && permission === "default" };
}
