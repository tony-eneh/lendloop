"use client";

import type { ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { activityLabel, formatRange, timeAgo } from "@/lib/format";
import { Badge, Card, StatusBadge } from "./ui";
import { ToolVisual } from "./ToolVisual";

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
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ToolVisual
          category={loan.toolCategory}
          name={loan.toolName}
          imageUrl={loan.toolImageUrl}
          className="h-14 w-14 shrink-0 rounded-md"
        />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-medium">{loan.toolName}</h3>
            <StatusBadge status={loan.status} />
            {loan.isOverdue && <Badge tone="red">overdue</Badge>}
          </div>
          <p className="mt-1 text-sm text-stone-600">
            {formatRange(loan.startDate, loan.endDate)} · {counterpartLabel} {loan.counterpartFirstName}
          </p>
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      <Activity items={loan.activity} />
    </Card>
  );
}

export function Activity({ items }: { items: LoanView["activity"] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-3 space-y-1 border-t border-stone-100 pt-3 text-xs text-stone-500">
      {items.map((event) => (
        <li key={event._id} title={event.detail} className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${event.status === "sent" ? "bg-emerald-500" : "bg-red-500"}`}
          />
          {activityLabel(event.kind, event.status)} {timeAgo(event.createdAt)}
        </li>
      ))}
    </ul>
  );
}
