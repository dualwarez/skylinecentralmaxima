import { createServerFn } from "@tanstack/react-start";
import { streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ROLE_VALUES, emailForUsername, passwordSchema, usernameSchema } from "./utils";

const credentialsSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  role: z.enum(ROLE_VALUES),
});

type AdminContext = { supabase: SupabaseClient<Database>; userId: string };

async function requireAdmin(context: AdminContext) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("Admin access required");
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
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: emailForUsername(data.username),
      password: data.password,
      email_confirm: true,
    });
    if (error || !created.user) throw new Error("User ID already exists or could not be created");
    const { error: profileError } = await supabaseAdmin.from("profiles").insert({ id: created.user.id, username: data.username });
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({ user_id: created.user.id, role: data.role });
    if (profileError || roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not finish employee setup");
    }
    return { id: created.user.id, username: data.username, role: data.role };
  });

export const listEmployees = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const [{ data: profiles, error: profileError }, { data: roles, error: roleError }] = await Promise.all([
      context.supabase.from("profiles").select("id, username, created_at").order("created_at", { ascending: true }).limit(200),
      context.supabase.from("user_roles").select("user_id, role").limit(500),
    ]);
    if (profileError || roleError) throw new Error("Could not load employees");
    // Channel partner logins are managed from the Channel partners screen.
    const partners = new Set(roles.filter(row => row.role === "channel_partner").map(row => row.user_id));
    return profiles.filter(profile => !partners.has(profile.id)).map(profile => ({
      ...profile,
      role: roles.find(row => row.user_id === profile.id)?.role ?? "viewer",
    }));
  });

export const updateEmployeeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), role: z.enum(ROLE_VALUES) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId && data.role !== "admin") throw new Error("You cannot remove your own admin role");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: deleteError } = await supabaseAdmin.from("user_roles").delete().eq("user_id", data.userId);
    if (deleteError) throw new Error("Could not change role");
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: data.userId, role: data.role });
    if (error) throw new Error("Could not change role");
    return { ok: true };
  });

export const deleteEmployee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.userId === context.userId) throw new Error("You cannot delete your own admin account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error("Could not delete employee");
    return { ok: true };
  });

export const resetEmployeePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), password: passwordSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: data.password });
    if (error) throw new Error("Could not reset password");
    return { ok: true };
  });

export const parseEmployeeCommand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ command: z.string().trim().min(3).max(400) }).parse(input))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: "Extract employee account details from the admin's Hindi, Hinglish or English instruction. Map the requested designation to exactly one role: admin for full control, site_head for the Site Head, closing_manager for a Closing Manager, sourcing_manager for a Sourcing Manager (channel partners), tele_caller for a Tele Caller, receptionist for Reception, viewer for read-only. Return a lowercase username containing only letters, numbers, dot, dash or underscore, 3-32 characters. If no user ID is stated, derive a short one from the instruction. If no password is stated, return an empty password; never invent a weak password.",
      input: [{ role: "user", content: data.command }],
      text: {
        format: {
          type: "json_schema",
          name: "employee_credentials",
          strict: true,
          schema: {
            type: "object",
            properties: {
              username: { type: "string" },
              password: { type: "string" },
              role: { type: "string", enum: ["admin", "site_head", "closing_manager", "sourcing_manager", "tele_caller", "receptionist", "viewer"] },
            },
            required: ["username", "password", "role"],
            additionalProperties: false,
          },
        },
      },
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    const parsed = credentialsSchema.extend({ password: z.string().max(72) }).safeParse(JSON.parse(text));
    if (!parsed.success) throw new Error("AI could not read those account details. Please use the manual form.");
    const password = parsed.data.password || `Cm!${crypto.randomUUID().replaceAll("-", "").slice(0, 13)}`;
    return { ...parsed.data, password: passwordSchema.parse(password) };
  });
