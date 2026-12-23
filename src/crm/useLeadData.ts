import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { loadStaff, type ActiveCall, type Lead, type LeadActivity, type SiteVisit, type StaffMember } from "./leads";

export type LeadData = {
  leads: Lead[];
  visits: SiteVisit[];
  /** Calls, stage changes and notes from the last 30 days, for counts. */
  recent: LeadActivity[];
  staff: StaffMember[];
  /** The client this login dialled and has not given feedback for. */
  activeCall: ActiveCall | null;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
};

const SETUP_MISSING = "The client and calls module is not set up in the database yet.";

/** Everything the role screens need. The database only returns rows this login may see. */
export function useLeadData(enabled: boolean, userId?: string): LeadData {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [visits, setVisits] = useState<SiteVisit[]>([]);
  const [recent, setRecent] = useState<LeadActivity[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!enabled) { setLoading(false); return; }
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const visitsSince = new Date(Date.now() - 60 * 86_400_000).toISOString();
    const [leadRes, visitRes, actRes, staffRes, callRes] = await Promise.all([
      supabase.rpc("crm_visible_leads").order("updated_at", { ascending: false }).limit(5000),
      supabase.from("crm_site_visits").select("*").gte("scheduled_at", visitsSince).order("scheduled_at").limit(3000),
      supabase.from("crm_lead_activities").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(10000),
      loadStaff().then(rows => ({ rows, error: null as unknown })).catch((cause: unknown) => ({ rows: [] as StaffMember[], error: cause })),
      userId ? supabase.from("crm_call_sessions").select("lead_id, started_at").eq("caller_id", userId).is("finished_at", null).maybeSingle() : null,
    ]);
    const failed = leadRes.error ?? visitRes.error ?? actRes.error;
    if (failed) setError(failed.code === "42P01" || failed.code === "PGRST205" ? SETUP_MISSING : failed.message);
    else setError("");
    setLeads(leadRes.data ?? []);
    setVisits(visitRes.data ?? []);
    setRecent(actRes.data ?? []);
    setStaff(staffRes.rows);
    setActiveCall(callRes?.data ?? null);
    setLoading(false);
  }, [enabled, userId]);

  useEffect(() => { void reload(); }, [reload]);

  return useMemo(() => ({ leads, visits, recent, staff, activeCall, loading, error, reload }), [leads, visits, recent, staff, activeCall, loading, error, reload]);
}
