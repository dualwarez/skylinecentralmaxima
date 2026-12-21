import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { redirect: location.href } });
    // A login without a CRM role (for example a self sign-up) gets no access.
    const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    if (error || !roles.length) {
      await supabase.auth.signOut();
      throw redirect({ to: "/auth", search: { redirect: "/", denied: true } });
    }
    // Channel partners only have their portal, which lives at "/".
    if (roles.every(row => row.role === "channel_partner") && location.pathname !== "/") throw redirect({ to: "/" });
  },
  component: () => <Outlet />,
});
