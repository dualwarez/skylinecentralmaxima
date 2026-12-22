import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
    // A login without a CRM role (for example a self sign-up) gets no access.
    const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    const { data: profile } = await supabase.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
    if (error || !roles.length || profile?.active === false) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth", search: { redirect: "/", denied: true } });
    }
    // Partners and the developer only have their own screen, which lives at "/".
    if (roles.every(row => row.role === "channel_partner" || row.role === "developer") && location.pathname !== "/") throw redirect({ to: "/" });
  },
  component: () => <Outlet />,
});
