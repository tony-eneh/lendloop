"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { Inbox, LayoutGrid, Menu, Send, Shield, Wrench } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Logo } from "@/components/Logo";
import { TrustedBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/app", label: "Browse", Icon: LayoutGrid },
  { href: "/app/listings", label: "My listings", Icon: Wrench },
  { href: "/app/requests", label: "My requests", Icon: Send },
  { href: "/app/incoming", label: "Incoming requests", Icon: Inbox },
];

function NavLinks({ vertical, onNavigate }: { vertical?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const items = me?.role === "admin" ? [...NAV, { href: "/app/admin", label: "Admin", Icon: Shield }] : NAV;
  return (
    <nav className={cn("flex gap-1 text-sm", vertical ? "flex-col" : "items-center")}>
      {items.map(({ href, label, Icon }) => {
        const active = href === "/app" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 transition-colors",
              vertical ? "min-h-11 text-base" : "py-1.5",
              active
                ? "bg-accent font-medium text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Member pages: top nav on desktop, a slide-out sheet on phones and tablets. */
export default function MemberLayout({ children }: { children: React.ReactNode }) {
  const me = useQuery(api.users.me);
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>
                  <Logo />
                </SheetTitle>
              </SheetHeader>
              <div className="px-3">
                <NavLinks vertical onNavigate={() => setOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
          <Link href="/" aria-label="LendLoop home" className="flex min-h-11 items-center">
            <Logo />
          </Link>
          <div className="hidden flex-1 lg:block">
            <NavLinks />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {me?.trustedLender && (
              <span className="hidden sm:inline-flex">
                <TrustedBadge />
              </span>
            )}
            <UserButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
