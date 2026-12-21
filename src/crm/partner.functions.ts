import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailForUsername, passwordSchema, usernameSchema } from "./utils";

type Context = { supabase: SupabaseClient<Database>; userId: string };

/**
 * Admin, Site Head and Manager manage every partner; a Sourcing Manager only
 * the partners tagged to him. The check runs with the caller's own login.
 */
async function requirePartnerManager(context: Context, partnerId: string) {
  const { data, error } = await context.supabase.rpc("crm_can_manage_cp", { _cp_id: partnerId });
  if (error || !data) throw new Error("Only the partner's Sourcing Manager, the Site Head or an admin can do this");
}

export const createPartnerLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ partnerId: z.string().uuid(), username: usernameSchema, password: passwordSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requirePartnerManager(context, data.partnerId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partner, error: partnerError } = await supabaseAdmin.from("crm_channel_partners").select("id, user_id, status").eq("id", data.partnerId).single();
    if (partnerError) throw new Error("Channel partner not found");
    if (partner.user_id) throw new Error("This partner already has a login. Reset its password instead.");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: emailForUsername(data.username),
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) throw new Error("User ID already exists or could not be created");
    const userId = created.user.id;
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({ id: userId, username: data.username });
    const { error: roleError } = profileError ? { error: profileError } : await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "channel_partner" });
    const { error: linkError } = profileError || roleError ? { error: profileError ?? roleError }
      : await supabaseAdmin.from("crm_channel_partners").update({ user_id: userId, status: "active" }).eq("id", data.partnerId).is("user_id", null);
    if (profileError || roleError || linkError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error("Could not finish the partner login");
    }
    return { username: data.username };
  });

export const resetPartnerPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ partnerId: z.string().uuid(), password: passwordSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requirePartnerManager(context, data.partnerId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partner } = await supabaseAdmin.from("crm_channel_partners").select("user_id").eq("id", data.partnerId).single();
    if (!partner?.user_id) throw new Error("This partner has no login yet");
    const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", partner.user_id);
    // Never touch a staff account through this screen.
    if (!roles?.length || roles.some(row => row.role !== "channel_partner")) throw new Error("This login is not a channel partner login");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(partner.user_id, { password: data.password });
    if (error) throw new Error("Could not reset password");
    const { data: profile } = await supabaseAdmin.from("profiles").select("username").eq("id", partner.user_id).single();
    return { username: profile?.username ?? "" };
  });

/** Turns a partner's login on or off without deleting its history. */
export const setPartnerAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ partnerId: z.string().uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await requirePartnerManager(context, data.partnerId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partner, error } = await supabaseAdmin.from("crm_channel_partners").update({ status: data.active ? "active" : "inactive" }).eq("id", data.partnerId).select("user_id").single();
    if (error) throw new Error("Could not change access");
    if (partner.user_id) {
      const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", partner.user_id);
      if (roles?.length && roles.every(row => row.role === "channel_partner")) {
        await supabaseAdmin.auth.admin.updateUserById(partner.user_id, { ban_duration: data.active ? "none" : "876000h" });
      }
    }
    return { ok: true };
  });
