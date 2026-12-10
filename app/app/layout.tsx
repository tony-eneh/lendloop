"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UserButton } from "@clerk/nextjs";
import { Inbox, LayoutGrid, Send, Shield, ShieldCheck, Wrench } from "lucide-react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Badge, Loading } from "@/components/ui";

const NAV = [
  { href: "/app", label: "Browse", Icon: LayoutGrid },
  { href: "/app/listings", label: "My listings", Icon: Wrench },
  { href: "/app/requests", label: "My requests", Icon: Send },
  { href: "/app/incoming", label: "Incoming requests", Icon: Inbox },
];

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

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useStoreUser();
  const me = useQuery(api.users.me, isAuthenticated && !isLoading ? {} : "skip");
  const pathname = usePathname();
  const nav = me?.role === "admin" ? [...NAV, { href: "/app/admin", label: "Admin", Icon: Shield }] : NAV;

  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
          <Link href="/" className="font-semibold tracking-tight">
            Lend<span className="text-brand-600">Loop</span>
          </Link>
          <nav className="flex flex-1 flex-wrap gap-1 text-sm">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 ${
                  pathname === item.href
                    ? "bg-brand-50 font-medium text-brand-700"
                    : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                <item.Icon aria-hidden className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </nav>
          {me?.trustedLender && (
            <Badge tone="green">
              <ShieldCheck aria-hidden className="mr-1 h-3 w-3" />
              Trusted Lender
            </Badge>
          )}
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        {isLoading ? (
          <Loading />
        ) : !isAuthenticated ? (
          <p className="text-sm text-stone-600">
            Convex did not accept your session. Check that the Clerk &quot;convex&quot; JWT
            template exists and CLERK_JWT_ISSUER_DOMAIN is set on the Convex deployment.
          </p>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
