"use client";

import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { LOAN_STATUSES, type LoanStatus } from "@/convex/lib/constants";
import { DataTable, Pager, SelectFilter, type Column } from "@/components/admin/DataTable";
import { useCursorPages, useUrlFilters } from "@/components/admin/table-state";
import { StatusBadge, ToneBadge } from "@/components/common";
import { ToolVisual } from "@/components/ToolVisual";
import { activityLabel, formatRange, timeAgo } from "@/lib/format";

type Loan = FunctionReturnType<typeof api.admin.loans>["page"][number];

export default function AdminLoansPage() {
  const [f, setF] = useUrlFilters(["status", "size"] as const);
  const overdueOnly = f.status === "overdue";
  const table = useCursorPages(
    api.admin.loans,
    {
      status: overdueOnly || !f.status ? undefined : (f.status as LoanStatus),
      overdueOnly: overdueOnly || undefined,
    },
    Number(f.size) || 10,
  );

  const columns: Column<Loan>[] = [
    {
      header: "Tool",
      className: "min-w-48",
      cell: (l) => (
        <div className="flex items-center gap-3">
          <ToolVisual category={l.toolCategory} name={l.toolName} imageUrl={l.toolImageUrl} className="size-10 shrink-0 rounded-md" />
          <span className="font-medium">{l.toolName}</span>
        </div>
      ),
    },
    {
      header: "Lender to borrower",
      className: "min-w-48",
      cell: (l) => (
        <span>
          {l.lenderName} <span className="text-muted-foreground">to</span> {l.borrowerName}
        </span>
      ),
    },
    { header: "Dates", className: "whitespace-nowrap", cell: (l) => formatRange(l.startDate, l.endDate) },
    {
      header: "Status",
      className: "whitespace-nowrap",
      cell: (l) => (
        <div className="flex gap-1">
          <StatusBadge status={l.status} />
          {l.isOverdue && <ToneBadge tone="red">overdue</ToneBadge>}
        </div>
      ),
    },
    {
      header: "Latest automation",
      className: "min-w-44 text-xs text-muted-foreground",
      cell: (l) => {
        const latest = l.activity[0];
        if (!latest) return "-";
        return (
          <span title={latest.detail} className="inline-flex items-center gap-1.5">
            <span className={`size-1.5 rounded-full ${latest.status === "sent" ? "bg-emerald-500" : "bg-red-500"}`} />
            {activityLabel(latest.kind, latest.status)} {timeAgo(latest.createdAt)}
          </span>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={table.rows}
      loading={table.loading}
      firstLoad={table.firstLoad}
      empty="No loans match these filters."
      filters={
        <SelectFilter
          label="Status"
          value={f.status}
          onChange={(status) => setF({ status })}
          options={[
            ...LOAN_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })),
            { value: "overdue", label: "Overdue" },
          ]}
        />
      }
      pager={
        <Pager
          {...table}
          rowCount={table.rows.length}
          onPrev={table.prev}
          onNext={table.next}
          onPageSize={(n) => setF({ size: String(n) })}
        />
      }
    />
  );
}
