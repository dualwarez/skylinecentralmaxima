import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ROLE_PRIORITY, ROLE_VALUES, emailForUsername, passwordSchema, usernameSchema } from "./utils";

const detailsSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the person's name").max(80, "Name is too long"),
  mobile: z.string().trim().regex(/^([6-9][0-9]{9})?$/, "Enter a 10-digit mobile number, or leave it empty"),
  role: z.enum(ROLE_VALUES),
});
const credentialsSchema = detailsSchema.extend({ username: usernameSchema, password: passwordSchema });

type AdminContext = { supabase: SupabaseClient<Database>; userId: string };

async function requireAdmin(context: AdminContext) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("Admin access required");
}

/** Partner logins are changed from the Partners screen only. */
async function requireTeamLogin(admin: SupabaseClient<Database>, userId: string) {
  const { data, error } = await admin.from("user_roles").select("role").eq("user_id", userId);
  if (error || data.some(row => row.role === "channel_partner")) throw new Error("This is not a team login");
}

function authErrorText(error: { code?: string | undefined; message?: string } | null, username = "") {
  if (error?.code === "email_exists" || error?.code === "user_already_exists") return `User ID "${username}" is already taken. Try another one.`;
  if (error?.code === "weak_password") return "This password is too easy to guess. Use the Generate button or choose a stronger one.";
  return `The login service refused this${error?.message ? `: ${error.message}` : ""}. Nothing was changed.`;
}

export const getCrmSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("user_roles").select("id").eq("role", "admin").limit(1);
  if (error) throw new Error("Could not check CRM setup");
  return { needsSetup: data.length === 0 };
});

export const bootstrapAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ username: z.literal("admin"), password: passwordSchema }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: checkError } = await supabaseAdmin.from("user_roles").select("id").eq("role", "admin").limit(1);
    if (checkError || existing.length) throw new Error("Primary admin is already set up");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: emailForUsername(data.username),
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) throw new Error("Could not create primary admin");
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({ id: created.user.id, username: data.username });
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({ user_id: created.user.id, role: "admin" });
    if (profileError || roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not finish admin setup");
    }
    return { ok: true };
  });

export const createEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => credentialsSchema.parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: taken } = await supabaseAdmin.from("profiles").select("id").eq("username", data.username).maybeSingle();
    if (taken) throw new Error(`User ID "${data.username}" is already taken. Try another one.`);
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: emailForUsername(data.username),
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) throw new Error(authErrorText(error, data.username));
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({ id: created.user.id, username: data.username, full_name: data.fullName, mobile: data.mobile || null });
    const { error: roleError } = profileError ? { error: profileError } : await supabaseAdmin.from("user_roles").insert({ user_id: created.user.id, role: data.role });
    if (profileError || roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("The login could not be saved, so nothing was created. Please try again.");
    }
    return { id: created.user.id, username: data.username, role: data.role };
  });

export const listEmployees = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: profiles, error: profileError }, { data: roles, error: roleError }, { data: logins }] = await Promise.all([
      context.supabase.from("profiles").select("id, username, full_name, mobile, active, created_at").order("created_at", { ascending: true }).limit(1000),
      context.supabase.from("user_roles").select("user_id, role").limit(2000),
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);
    if (profileError || roleError) throw new Error("Could not load the team");
    const lastSeen = new Map((logins?.users ?? []).map(user => [user.id, user.last_sign_in_at ?? null]));
    // Channel partner logins are managed from the Partners screen.
    const partners = new Set(roles.filter(row => row.role === "channel_partner").map(row => row.user_id));
    return profiles.filter(profile => !partners.has(profile.id)).map(profile => ({
      ...profile,
      role: ROLE_PRIORITY.find(role => roles.some(row => row.user_id === profile.id && row.role === role)) ?? "viewer",
      last_sign_in_at: lastSeen.get(profile.id) ?? null,
    }));
  });

/** Name, mobile and designation of an existing login. */
export const updateEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => detailsSchema.extend({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId && data.role !== "admin") throw new Error("You cannot remove your own admin role");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await requireTeamLogin(supabaseAdmin, data.userId);
    const { error: profileError } = await supabaseAdmin.from("profiles").update({ full_name: data.fullName, mobile: data.mobile || null }).eq("id", data.userId);
    if (profileError) throw new Error("Could not save the details");
    // Add the new role before removing the old one, so the login is never left without a role.
    const { error } = await supabaseAdmin.from("user_roles").upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (error) throw new Error("Could not change the role");
    const { error: deleteError } = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId).neq("role", data.role);
    if (deleteError) throw new Error("Could not remove the old role");
    return { ok: true };
  });

/** Switches a login off or on. Its clients and history stay as they are. */
export const setEmployeeAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId) throw new Error("You cannot switch off your own login");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await requireTeamLogin(supabaseAdmin, data.userId);
    const { error: banError } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: data.active ? "none" : "876000h" });
    if (banError) throw new Error("Could not change access");
    const { error } = await supabaseAdmin.from("profiles").update({ active: data.active }).eq("id", data.userId);
    if (error) throw new Error("Could not change access");
    return { ok: true };
  });

export const deleteEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId) throw new Error("You cannot delete your own admin account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await requireTeamLogin(supabaseAdmin, data.userId);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error("This login could not be deleted. Switch it off instead.");
    return { ok: true };
  });

export const resetEmployeePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), password: passwordSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await requireTeamLogin(supabaseAdmin, data.userId);
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: data.password });
    if (error) throw new Error(authErrorText(error));
    return { ok: true };
  });
