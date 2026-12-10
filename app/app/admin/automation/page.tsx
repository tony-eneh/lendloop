"use client";

import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { DataTable, Pager, SelectFilter, type Column } from "@/components/admin/DataTable";
import { useCursorPages, useUrlFilters } from "@/components/admin/table-state";
import { ToneBadge } from "@/components/common";
import { activityLabel, timeAgo } from "@/lib/format";

type Event = FunctionReturnType<typeof api.admin.automation>["page"][number];
type Kind = Event["kind"];

export default function AdminAutomationPage() {
  const [f, setF] = useUrlFilters(["kind", "status", "size"] as const);
  const table = useCursorPages(
    api.admin.automation,
    {
      kind: (f.kind || undefined) as Kind | undefined,
      status: (f.status || undefined) as "sent" | "failed" | undefined,
    },
    Number(f.size) || 20,
  );

  const columns: Column<Event>[] = [
    {
      header: "When",
      className: "whitespace-nowrap text-muted-foreground",
      cell: (e) => <span title={new Date(e.createdAt).toLocaleString()}>{timeAgo(e.createdAt)}</span>,
    },
    {
      header: "Event",
      className: "whitespace-nowrap",
      cell: (e) => <ToneBadge tone={e.status === "sent" ? "green" : "red"}>{activityLabel(e.kind, e.status)}</ToneBadge>,
    },
    { header: "Tool", className: "whitespace-nowrap", cell: (e) => e.toolName ?? <span className="text-muted-foreground">-</span> },
    {
      header: "Detail",
      className: "min-w-72 whitespace-normal text-muted-foreground",
      cell: (e) => <span className="line-clamp-2 break-words">{e.detail ?? "-"}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={table.rows}
      loading={table.loading}
      firstLoad={table.firstLoad}
      empty="No automation events match these filters."
      filters={
        <>
          <SelectFilter
            label="Type"
            value={f.kind}
            onChange={(kind) => setF({ kind })}
            options={[
              { value: "request_notification", label: "Notification" },
              { value: "overdue_reminder", label: "Reminder" },
              { value: "failure", label: "Workflow failure" },
            ]}
          />
          <SelectFilter
            label="Result"
            value={f.status}
            onChange={(status) => setF({ status })}
            options={[
              { value: "sent", label: "Sent" },
              { value: "failed", label: "Failed" },
            ]}
          />
        </>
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
