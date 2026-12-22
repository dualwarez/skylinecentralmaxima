import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { callLog, callProblem, callQueue, callsOf, nextCallTime, type ActiveCall, type Lead, type LeadActivity } from "@/crm/leads";

const api = vi.hoisted(() => ({ calls: [] as { name: string; args: unknown }[], dialled: [] as string[] }));
vi.mock("@/crm/dialer", () => ({ openDialer: (phone: string) => { api.dialled.push(phone); } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: async (name: string, args: unknown) => {
  api.calls.push({ name, args });
  if (name === "crm_dial") return { data: { phone: "9999900021" }, error: null };
  if (name === "crm_finish_call") return { data: { next: "2026-12-30T05:30:00Z", visit_code: null }, error: null };
  return { data: null, error: null };
} } }));
import { CallDesk } from "@/crm/CallDesk";

const lead = (id: string, extra: Partial<Lead> = {}) => ({ id, name: `Client ${id}`, phone: `******${id.padStart(4, "0")}`, alt_phone: null, stage: "new", temperature: null, source: "channel_partner", source_detail: "Firm", requirement: [], budget: null, location: null, notes: null, owner_id: "me", created_by: null, cp_id: null, last_contacted_at: null, next_follow_up_at: null, created_at: `2026-12-0${id}T05:00:00Z`, ...extra }) as unknown as Lead;
const now = new Date("2026-12-22T12:00:00+05:30");
const alerts = { now, due: [], ringing: null, dismiss: () => undefined, ask: () => undefined, canAsk: false };
const desk = (leads: Lead[], activeCall: ActiveCall | null, onMessage = vi.fn()) => <CallDesk role="tele_caller" userId="me" alerts={alerts} onOpen={vi.fn()} onAdd={vi.fn()} onMessage={onMessage}
  data={{ leads, visits: [], recent: [], staff: [], activeCall, loading: false, error: "", reload: async () => undefined }} />;
beforeEach(() => { api.calls.length = 0; api.dialled.length = 0; window.scrollTo = vi.fn() as never; });

it("shows one covered number and opens only that one in the dialer", async () => {
  const { container } = render(desk([lead("1"), lead("2")], null));
  expect(screen.getByText("•••••• 0001")).toBeTruthy();
  expect(container.textContent).not.toContain("0002");
  expect(screen.queryByText("Save feedback")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Call now/ }));
  await waitFor(() => expect(api.dialled).toEqual(["9999900021"]));
  expect(container.innerHTML).not.toContain("9999900021");
});

it("keeps the next client closed until feedback, and needs a time for a follow-up", async () => {
  const onMessage = vi.fn();
  render(desk([lead("1"), lead("2")], { lead_id: "1", started_at: now.toISOString() }, onMessage));
  expect((screen.getByRole("button", { name: /Client 2/ }) as HTMLButtonElement).disabled).toBe(true);
  const save = screen.getByRole("button", { name: /Save feedback/ }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: /Follow-up/ }));
  fireEvent.click(save);
  expect(screen.getByRole("alert").textContent).toBe("Choose the follow-up date and time.");
  expect(api.calls.some(call => call.name === "crm_finish_call")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Tomorrow 11 am" }));
  fireEvent.click(save);
  await waitFor(() => expect(onMessage).toHaveBeenCalled());
  expect(api.calls.find(call => call.name === "crm_finish_call")!.args).toMatchObject({ _status: "follow_up", _remark: "" });
});

it("takes a new number by itself when the list is empty", async () => {
  render(desk([], null));
  await waitFor(() => expect(api.calls.filter(call => call.name === "crm_claim_next")).toHaveLength(1));
  expect(await screen.findByText("No client is waiting")).toBeTruthy();
});

it("orders due follow-ups hot first, then new numbers", () => {
  const called = { last_contacted_at: "2026-12-20T05:00:00Z", stage: "contacted" };
  const queue = callQueue([lead("1"), lead("2", { ...called, next_follow_up_at: "2026-12-21T05:00:00Z", temperature: "cold" }), lead("3", { ...called, next_follow_up_at: "2026-12-22T05:00:00Z", temperature: "hot" }),
    lead("4", { ...called, next_follow_up_at: "2026-12-24T05:00:00Z" }), lead("5", { stage: "lost" })], now);
  expect(queue.next.map(item => item.id)).toEqual(["3", "2", "1"]);
  expect(queue.later.map(item => item.id)).toEqual(["4"]);
});

it("leaves a client with the Tele Caller who took it, and shows a Sourcing Manager only unclaimed partner clients to call", () => {
  const leads = [lead("1"), lead("2", { owner_id: "other", cp_id: "cp" }), lead("3", { owner_id: null }), lead("4", { owner_id: null, cp_id: "cp" })];
  expect(callsOf(leads, "me", "sourcing_manager").map(item => item.id)).toEqual(["1", "4"]);
  expect(callsOf(leads, "me", "tele_caller").map(item => item.id)).toEqual(["1"]);
});

it("suggests the next call inside calling hours", () => {
  const evening = new Date(2026, 11, 22, 18, 45);
  expect(nextCallTime("busy", evening)!.getHours()).toBe(10);
  expect(nextCallTime("not_answered", new Date(2026, 11, 22, 12, 0))!.getHours()).toBe(14);
  expect(nextCallTime("hot", evening)!.getDate()).toBe(23);
  expect(nextCallTime("follow_up", evening)).toBeNull();
  const base = { followUp: "", visitAt: "", reason: "" };
  expect(callProblem({ ...base, status: "" })).not.toBe("");
  expect(callProblem({ ...base, status: "invalid" })).toBe("");
  expect(callProblem({ ...base, status: "visit" })).not.toBe("");
  expect(callProblem({ ...base, status: "lost" })).not.toBe("");
});

it("never names the partner to a Tele Caller", () => {
  const { container } = render(desk([lead("1", { source_detail: "Shree Realty" })], null));
  expect(container.textContent).not.toContain("Shree Realty");
  expect(container.textContent).not.toContain("Channel partner");
});

it("logs who called each partner client last, then the ones nobody called", () => {
  const call = (lead_id: string, created_by: string, created_at: string) => ({ lead_id, created_by, created_at, kind: "call" }) as unknown as LeadActivity;
  const log = callLog([lead("1"), lead("2", { last_contacted_at: "2026-12-21T05:00:00Z" })], [call("2", "tc1", "2026-12-20T05:00:00Z"), call("2", "tc2", "2026-12-21T05:00:00Z")]);
  expect(log.map(row => [row.lead.id, row.last?.created_by ?? null, row.count])).toEqual([["2", "tc2", 2], ["1", null, 0]]);
});
