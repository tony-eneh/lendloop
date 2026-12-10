"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { ArrowLeft } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { ADMIN_NAV } from "@/components/admin/nav";
import { Empty, Loading } from "@/components/common";
import { Logo } from "@/components/Logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";

function AdminSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="px-4 py-3">
        <Link href="/app/admin" className="flex min-h-11 items-center gap-2">
          <Logo />
          <span className="rounded bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground">Admin</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Manage</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {ADMIN_NAV.map(({ href, label, Icon }) => {
                const active = href === "/app/admin" ? pathname === href : pathname.startsWith(href);
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild isActive={active} tooltip={label}>
                      <Link href={href} onClick={() => setOpenMobile(false)}>
                        <Icon aria-hidden />
                        <span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/app">
                <ArrowLeft aria-hidden />
                <span>Back to the board</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

/**
 * Admin console shell: a sidebar per admin area (off-canvas on phones).
 * The role check here only decides what to render; every admin query and
 * mutation checks the role again on the server (requireAdmin).
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = useQuery(api.users.me);
  const pathname = usePathname();
  const title = ADMIN_NAV.find((n) => n.href === pathname)?.label ?? "Admin";

  if (me === undefined) return <Loading className="mx-auto max-w-5xl p-6" />;
  if (me?.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Empty title="Admins only">
          This area is for LendLoop admins.{" "}
          <Link href="/app" className="font-medium text-primary hover:underline">
            Back to the board
          </Link>
        </Empty>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" aria-label="Toggle admin menu" />
          <h1 className="font-medium">{title}</h1>
          <div className="ml-auto">
            <UserButton />
          </div>
        </header>
        <div className="mx-auto w-full max-w-6xl p-4 sm:p-6">
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
