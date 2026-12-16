import { useCrmAuth } from "@/crm/auth";

export { CrmAuthProvider as ProjectionAuthProvider } from "@/crm/auth";

export function useProjectionAuth() {
  const { user, loading } = useCrmAuth();
  return { user, loading };
}
