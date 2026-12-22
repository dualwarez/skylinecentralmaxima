import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const calls = vi.hoisted(() => [] as { name: string; args: Record<string, unknown> }[]);
const valid = /^[6-9]\d{9}$/;
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      const kind = (phone: string) => phone === "9999900022" ? "duplicate" : phone === "9999900023" ? "already_yours" : "new";
      if (name === "crm_cp_profile") return { data: [{ firm_name: "Test Firm", contact_name: "Test", sourcing_manager: null }], error: null };
      if (name === "crm_cp_check") return { data: (args["_phones"] as string[]).map(phone => ({ phone, result: valid.test(phone) ? kind(phone) : "invalid" })), error: null };
      if (name === "crm_cp_submit") return { data: (args["_rows"] as { phone: string; name: string }[]).map(row => ({ ...row, result: kind(row.phone) === "new" ? "added" : kind(row.phone) })), error: null };
      if (name === "crm_cp_dashboard") return { data: [{ row_id: "1", kind: "added", phone: "9999900021", name: "Ramesh", given_at: "2026-12-22", tag_state: "active", tag_until: "2027-02-05", requirement: "1 bhk", budget: "45 lakh", location: null, remark: "wants Sunday visit" }], error: null };
      return { data: name === "crm_cp_terms" ? {} : [], error: null };
    },
  },
}));

import { PartnerPortal } from "@/crm/PartnerPortal";

it("shows need and remark, and reports every problem number after an upload", async () => {
  render(<PartnerPortal onSignOut={async () => undefined} />);
  expect(await screen.findByText("wants Sunday visit")).toBeTruthy();
  expect(screen.getByText("1 bhk · 45 lakh")).toBeTruthy();

  fireEvent.click(screen.getAllByRole("button", { name: /Add numbers/ })[0]!);
  fireEvent.click(screen.getByRole("button", { name: /paste/i }));
  fireEvent.change(document.querySelector("textarea")!, { target: { value: [
    "Ramesh 9999900021", "Ramesh 9999900021", "9999900022 call later", "Sunita 9999900023", "Imran 999990002", "Kavita 999990002555",
  ].join("\n") } });
  fireEvent.click(screen.getByRole("button", { name: /check|find|read/i }));
  const wrong = await screen.findByLabelText("Correct mobile for Kavita");
  fireEvent.change(wrong, { target: { value: "99999 00025" } });
  fireEvent.blur(wrong);
  fireEvent.click(await screen.findByRole("button", { name: "Add 2 new" }));

  const report = await screen.findByText("6 in your list: 2 added, 4 not added.");
  const box = within(report.closest("section")!);
  for (const [text, count] of [["In your list", 6], ["Added", 2], ["Duplicate, already with us", 1], ["Wrong numbers", 1], ["Already given by you", 1], ["Repeated in your list", 1]] as const)
    expect(box.getAllByText((_, node) => node?.textContent === `${text} ${count}`).length).toBeGreaterThan(0);
  expect(box.getByText("Only 9 digits, 1 missing")).toBeTruthy();
  await waitFor(() => expect(calls.some(call => call.name === "crm_cp_log_upload")).toBe(true));
  const sent = calls.find(call => call.name === "crm_cp_submit")!.args["_rows"] as { phone: string }[];
  expect(sent.map(row => row.phone)).toEqual(["9999900021", "9999900022", "9999900025"]);
});
