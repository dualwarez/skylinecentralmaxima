import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const box = vi.hoisted(() => ({ calls: [] as string[], rpc: {} as Record<string, unknown>, fail: "" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: async (name: string) => { box.calls.push(name); return name === "crm_take_client" && box.fail ? { data: null, error: { message: box.fail } } : { data: box.rpc[name] ?? null, error: null }; } } }));
import { ComingClients } from "@/crm/ComingClients";
import { DeveloperDashboard } from "@/crm/DeveloperDashboard";
import { PersonSheet, TeamOverview, memberStats } from "@/crm/TeamOverview";
import type { LeadData } from "@/crm/useLeadData";
import type { Unit } from "@/crm/units";

const hour = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const client = { lead_id: "l1", name: "Asha Rao", phone: "******0021", mine: false, closing_manager_id: null, closing_manager: null, temperature: "hot", stage: "visit_scheduled", requirement: ["1 BHK"], budget: "₹45L", location: "Diva", source: "tele_calling", visit_at: hour(26), visit_code: "CL1234", caller: "Ravi", last_call_at: hour(-1), last_remark: "Wants to come with family", next_follow_up_at: null };
const lead = (over: object) => ({ id: "l1", name: "Asha Rao", owner_id: "u1", closing_manager_id: null, stage: "interested", temperature: "hot", next_follow_up_at: hour(-30), ...over });
const data = { leads: [lead({}), lead({ id: "l2", name: "Sold One", stage: "sold" }), lead({ id: "l3", name: "Other", owner_id: "u2" })], visits: [], staff: [], activeCall: null, loading: false, error: "", reload: async () => {},
  recent: [{ id: "a1", kind: "call", outcome: "connected", notes: "Good talk", lead_id: "l1", created_by: "u1", created_at: hour(0) }, { id: "a2", kind: "call", lead_id: "l3", created_by: "u2", created_at: hour(0) }] } as unknown as LeadData;
const member = { id: "u1", username: "ravi", full_name: "Ravi Kumar", mobile: "9820012345", role: "tele_caller", active: true, created_at: hour(-900), last_sign_in_at: hour(-5), partners: 0, partner_numbers: 0 };

beforeEach(() => { box.calls = []; box.rpc = {}; box.fail = ""; });

it("shows a hot client's details to a Closing Manager, with the number covered until taken", async () => {
  box.rpc = { crm_closing_clients: [client], crm_take_client: "Asha Rao" };
  const taken = vi.fn(async () => {});
  render(<ComingClients version={1} onOpen={() => {}} onTaken={taken} />);
  await waitFor(() => screen.getByText("Asha Rao"));
  for (const text of ["1 BHK", "₹45L", "Diva", "Wants to come with family"]) expect(screen.getByText(text)).toBeTruthy();
  expect(document.querySelector("a[href^='tel:']")).toBeNull();
  fireEvent.click(screen.getByText("Take this client"));
  await waitFor(() => expect(taken).toHaveBeenCalledWith("Asha Rao is now your client."));
});

it("tells a Closing Manager who was faster", async () => {
  box.rpc = { crm_closing_clients: [client] };
  box.fail = "Meera has already taken this client";
  const taken = vi.fn(async () => {});
  render(<ComingClients version={1} onOpen={() => {}} onTaken={taken} />);
  fireEvent.click(await screen.findByText("Take this client"));
  await screen.findByText(box.fail);
  expect(taken).not.toHaveBeenCalled();
});

it("counts only this person's work", () => {
  const stats = memberStats("u1", data, []);
  expect([stats.callsToday, stats.open.length, stats.hot.length, stats.overdue.length]).toEqual([1, 1, 1, 1]);
});

it("gives the Site Head every employee and their details", () => {
  const onPerson = vi.fn();
  render(<TeamOverview data={data} units={[]} team={{ members: [member], error: "", load: async () => {} }} onPerson={onPerson} />);
  fireEvent.click(screen.getByText("Ravi Kumar"));
  expect(onPerson).toHaveBeenCalledWith("u1");
  const onOpen = vi.fn();
  render(<PersonSheet member={member} data={data} units={[] as Unit[]} onOpen={onOpen} onClose={() => {}} />);
  expect(screen.getByText("98200 12345")).toBeTruthy();
  fireEvent.click(screen.getByText("Asha Rao"));
  expect(onOpen).toHaveBeenCalledWith("l1");
});

it("shows the developer progress and nothing about money or enquiries", async () => {
  box.rpc = { crm_developer_dashboard: { units: [1, 2, 3, 4].map(n => ({ id: `${n}`, tower: "Tower 1", floor: 1, unit_number: `10${n}`, unit_type: "1 BHK", carpet: 340, status: n === 1 ? "booked" : "available" })), months: [{ month: "2026-12", bookings: 1 }] } };
  render(<DeveloperDashboard />);
  await screen.findByText("1 of 4 sold (25%)");
  expect(document.body.textContent).not.toMatch(/₹|received|enquir|visit|channel partner/i);
});
