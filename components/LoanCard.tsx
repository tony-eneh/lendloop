"use client";

import type { ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { activityLabel, formatRange, timeAgo } from "@/lib/format";
import { StatusBadge, ToneBadge } from "./common";
import { ToolVisual } from "./ToolVisual";
import { Card, CardContent } from "./ui/card";

export type LoanView = FunctionReturnType<typeof api.loans.myRequests>[number];

/** A loan with its status, dates and recent automation activity from n8n. */
export function LoanCard({
  loan,
  counterpartLabel,
  actions,
}: {
  loan: LoanView;
  counterpartLabel: string;
  actions?: ReactNode;
}) {
  return (
    <Card size="sm">
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <ToolVisual
              category={loan.toolCategory}
              name={loan.toolName}
              imageUrl={loan.toolImageUrl}
              className="size-14 shrink-0 rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium">{loan.toolName}</h3>
                <StatusBadge status={loan.status} />
                {loan.isOverdue && <ToneBadge tone="red">overdue</ToneBadge>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatRange(loan.startDate, loan.endDate)} · {counterpartLabel} {loan.counterpartFirstName}
              </p>
            </div>
          </div>
          {actions && <div className="flex flex-wrap gap-2 sm:shrink-0 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
        </div>
        <Activity items={loan.activity} />
      </CardContent>
    </Card>
  );
}

export function Activity({ items }: { items: LoanView["activity"] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
      {items.map((event) => (
        <li key={event._id} title={event.detail} className="flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${event.status === "sent" ? "bg-emerald-500" : "bg-red-500"}`} />
          {activityLabel(event.kind, event.status)} {timeAgo(event.createdAt)}
        </li>
      ))}
    </ul>
  );
}
