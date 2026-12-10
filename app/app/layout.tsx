"use client";

import { useEffect, useState } from "react";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Loading } from "@/components/common";

/** Ensures the Convex user row exists before rendering any signed-in page. */
function useStoreUser() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const storeUser = useMutation(api.users.store);
  const [stored, setStored] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    storeUser().then(() => setStored(true));
  }, [isAuthenticated, storeUser]);

  return { isLoading: isLoading || (isAuthenticated && !stored), isAuthenticated };
}

/**
 * Signed-in area. Member pages use the top-nav shell in (member)/layout.tsx,
 * admin pages the sidebar shell in admin/layout.tsx.
 */
export default function SignedInLayout({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useStoreUser();
  if (isLoading) return <Loading className="mx-auto max-w-5xl p-6" />;
  if (!isAuthenticated) {
    return (
      <p className="mx-auto max-w-xl p-6 text-sm text-muted-foreground">
        Convex did not accept your session. Check that the Clerk Convex integration is active and
        CLERK_JWT_ISSUER_DOMAIN is set on the Convex deployment.
      </p>
    );
  }
  return <>{children}</>;
}
