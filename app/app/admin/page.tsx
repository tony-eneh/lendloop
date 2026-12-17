"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { AlertTriangle, ArrowRight, Clock, Handshake, Users, Wrench, type LucideIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Loading } from "@/components/common";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function Stat({
  label,
  value,
  cap,
  href,
  Icon,
  alert,
}: {
  label: string;
  value: number;
  cap: number;
  href: string;
  Icon: LucideIcon;
  alert?: boolean;
}) {
  return (
    <Link href={href} className="press group rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      <Card size="sm" className="h-full transition-shadow duration-(--duration-fast) group-hover:shadow-md">
        <CardContent className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className={cn("mt-1 text-2xl font-semibold tabular-nums", alert && value > 0 && "text-destructive")}>
              {value >= cap ? `${cap}+` : value}
            </p>
          </div>
          <span
            className={cn(
              "flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground",
              alert && value > 0 && "bg-red-50 text-destructive",
            )}
          >
            <Icon aria-hidden className="size-4" />
          </span>
        </CardContent>
        <p className="flex items-center gap-1 px-3 text-xs text-muted-foreground group-hover:text-foreground">
          View <ArrowRight aria-hidden className="size-3" />
        </p>
      </Card>
    </Link>
  );
}

export default function AdminOverviewPage() {
  const stats = useQuery(api.admin.overview);
  if (stats === undefined) return <Loading rows={2} />;
  const { cap } = stats;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">What needs attention across the neighborhood.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Members" value={stats.members} cap={cap} href="/app/admin/members" Icon={Users} />
        <Stat label="Listings" value={stats.listings} cap={cap} href="/app/admin/listings" Icon={Wrench} />
        <Stat label="Pending requests" value={stats.requested} cap={cap} href="/app/admin/loans?status=requested" Icon={Clock} />
        <Stat label="Active loans" value={stats.active} cap={cap} href="/app/admin/loans?status=approved" Icon={Handshake} />
        <Stat label="Overdue loans" value={stats.overdue} cap={cap} href="/app/admin/loans?status=overdue" Icon={AlertTriangle} alert />
        <Stat
          label="Automation failures (7 days)"
          value={stats.failures}
          cap={cap}
          href="/app/admin/automation?status=failed"
          Icon={AlertTriangle}
          alert
        />
      </div>
    </div>
  );
}
