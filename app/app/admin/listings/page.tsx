"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, type Category } from "@/convex/lib/constants";
import { DataTable, Pager, SearchFilter, SelectFilter, type Column } from "@/components/admin/DataTable";
import { useCursorPages, useDebouncedText, useUrlFilters } from "@/components/admin/table-state";
import { CategoryIcon } from "@/components/category";
import { ConfirmAction, ToneBadge, TrustedBadge } from "@/components/common";
import { ToolVisual } from "@/components/ToolVisual";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";
import { categoryLabel, conditionLabel, formatDate } from "@/lib/format";

type Listing = FunctionReturnType<typeof api.admin.listings>["page"][number];

export default function AdminListingsPage() {
  const [f, setF] = useUrlFilters(["q", "category", "size"] as const);
  const [search, setSearch] = useDebouncedText(f.q, (q) => setF({ q }));
  const table = useCursorPages(
    api.admin.listings,
    { search: f.q || undefined, category: (f.category || undefined) as Category | undefined },
    Number(f.size) || 10,
  );
  const removeTool = useMutation(api.admin.removeTool);

  async function remove(listing: Listing) {
    try {
      await removeTool({ toolId: listing._id });
      toast.success(`Removed ${listing.name}`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const columns: Column<Listing>[] = [
    {
      header: "Tool",
      className: "min-w-56",
      cell: (t) => (
        <div className="flex items-center gap-3">
          <ToolVisual category={t.category} name={t.name} imageUrl={t.imageUrl} className="size-10 shrink-0 rounded-md" />
          <div>
            <p className="font-medium">{t.name}</p>
            <p className="text-xs text-muted-foreground">{conditionLabel(t.condition)}</p>
          </div>
        </div>
      ),
    },
    {
      header: "Category",
      className: "whitespace-nowrap",
      cell: (t) => (
        <span className="inline-flex items-center gap-1.5">
          <CategoryIcon category={t.category} />
          {categoryLabel(t.category)}
        </span>
      ),
    },
    {
      header: "Owner",
      className: "min-w-40",
      cell: (t) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {t.ownerName}
          {t.ownerTrusted && <TrustedBadge />}
        </div>
      ),
    },
    {
      header: "Status",
      className: "whitespace-nowrap",
      cell: (t) =>
        t.onLoanUntil ? (
          <ToneBadge tone="amber">On loan until {formatDate(t.onLoanUntil)}</ToneBadge>
        ) : (
          <ToneBadge tone="green">Available</ToneBadge>
        ),
    },
    {
      header: "Actions",
      className: "w-12 text-right",
      cell: (t) => (
        <ConfirmAction
          title={`Remove "${t.name}"?`}
          description={`This removes ${t.ownerName}'s listing and its photo. Pending requests are declined and the borrowers notified. A tool that is out on loan cannot be removed.`}
          confirmLabel="Remove listing"
          onConfirm={() => remove(t)}
          trigger={
            <Button variant="ghost" size="icon" aria-label={`Remove ${t.name}`} className="text-destructive hover:text-destructive">
              <Trash2 />
            </Button>
          }
        />
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={table.rows}
      loading={table.loading}
      firstLoad={table.firstLoad}
      empty="No listings match these filters."
      filters={
        <>
          <SearchFilter id="listing-search" value={search} onChange={setSearch} placeholder="Search tool name" />
          <SelectFilter
            label="Category"
            value={f.category}
            onChange={(category) => setF({ category })}
            options={CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c) }))}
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
