import { render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const box = vi.hoisted(() => ({ emit: (_event: string, _session: unknown) => {}, fail: false, role: "tele_caller" }));
vi.mock("@tanstack/react-router", () => { const router = { invalidate: vi.fn() }; const go = vi.fn(); return { useRouter: () => router, useNavigate: () => go }; });
vi.mock("@tanstack/react-query", () => { const client = { invalidateQueries: vi.fn(), cancelQueries: vi.fn(), clear: vi.fn() }; return { useQueryClient: () => client }; });
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getUser: async () => ({ data: { user: { id: "u1" } } }),
    onAuthStateChange: (listener: (event: string, session: unknown) => void) => { box.emit = listener; return { data: { subscription: { unsubscribe: () => {} } } }; },
  },
  from: (table: string) => ({ select: () => ({ eq: () => table === "user_roles"
    ? new Promise(resolve => setTimeout(resolve, 15)).then(() => box.fail ? { data: null, error: { message: "offline" } } : { data: [{ role: box.role }], error: null })
    : { maybeSingle: async () => ({ data: { username: "tc1", full_name: null } }) } }) }),
} }));
import { CrmAuthProvider, useCrmAuth } from "@/crm/auth";

let mounts = 0;
function Feedback() { useState(() => { mounts += 1; return 0; }); return <input aria-label="Remark" />; }
function Screen() { const { role } = useCrmAuth(); return role ? <><b>{role}</b><Feedback /></> : <i>no role</i>; }
// Outside act(), which would merge "role cleared" and "role loaded" into one update and hide the flicker.
async function comeBack(id: string) {
  const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  env.IS_REACT_ACT_ENVIRONMENT = false;
  box.emit("SIGNED_IN", { user: { id } });
  await new Promise(resolve => setTimeout(resolve, 60));
  env.IS_REACT_ACT_ENVIRONMENT = true;
}

beforeEach(() => { mounts = 0; box.fail = false; box.role = "tele_caller"; });

it("keeps the screen when the same person comes back to the tab, even offline", async () => {
  render(<CrmAuthProvider><Screen /></CrmAuthProvider>);
  await waitFor(() => screen.getByText("tele_caller"));
  await comeBack("u1");
  box.fail = true;
  await comeBack("u1");
  expect(screen.getByText("tele_caller")).toBeTruthy();
  expect(mounts).toBe(1);
});

it("starts afresh when someone else signs in", async () => {
  render(<CrmAuthProvider><Screen /></CrmAuthProvider>);
  await waitFor(() => screen.getByText("tele_caller"));
  box.role = "sourcing_manager";
  await comeBack("u2");
  await waitFor(() => screen.getByText("sourcing_manager"));
  expect(mounts).toBe(2);
});
