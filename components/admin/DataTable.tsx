"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { PAGE_SIZES } from "./table-state";

export type Column<Row> = {
  header: string;
  cell: (row: Row) => ReactNode;
  className?: string;
};

/**
 * Admin data table: filters on top, rows, pager at the bottom. On narrow
 * screens the table scrolls sideways inside the card, never the page.
 */
export function DataTable<Row extends { _id: string }>({
  columns,
  rows,
  loading,
  firstLoad,
  empty,
  filters,
  pager,
}: {
  columns: Column<Row>[];
  rows: Row[];
  loading: boolean;
  firstLoad: boolean;
  empty: ReactNode;
  filters?: ReactNode;
  pager: ReactNode;
}) {
  return (
    <Card className="gap-0 py-0">
      {filters && <div className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:flex-wrap sm:items-center">{filters}</div>}
      <div className={cn("transition-opacity duration-(--duration-base)", loading && !firstLoad && "opacity-60")} aria-busy={loading}>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              {columns.map((c) => (
                <TableHead key={c.header} className={cn("px-3 text-xs font-medium text-muted-foreground uppercase", c.className)}>
                  {c.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {firstLoad ? (
              Array.from({ length: 5 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={columns.length} className="px-3">
                    <Skeleton className="h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="py-10 text-center text-sm whitespace-normal text-muted-foreground">
                  {empty}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row._id}>
                  {columns.map((c) => (
                    <TableCell key={c.header} className={cn("px-3", c.className)}>
                      {c.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <div className="border-t p-3">{pager}</div>
    </Card>
  );
}

export function Pager({
  pageIndex,
  pageSize,
  rowCount,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onPageSize,
}: {
  pageIndex: number;
  pageSize: number;
  rowCount: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onPageSize: (size: number) => void;
}) {
  const from = rowCount === 0 ? 0 : pageIndex * pageSize + 1;
  const to = pageIndex * pageSize + rowCount;
  return (
    <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span>Rows per page</span>
        <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
          <SelectTrigger size="sm" className="w-18" aria-label="Rows per page">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span className="text-muted-foreground" aria-live="polite">
          {rowCount === 0 ? "No results" : `Showing ${from} to ${to}`} · page {pageIndex + 1}
        </span>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" onClick={onPrev} disabled={!hasPrev} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" onClick={onNext} disabled={!hasNext} aria-label="Next page">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Text search box for the filter bar. */
export function SearchFilter({
  value,
  onChange,
  placeholder,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  id: string;
}) {
  return (
    <div className="relative sm:w-64">
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-8"
      />
    </div>
  );
}

/** A labelled select for the filter bar; "all" clears the filter. */
export function SelectFilter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger className="w-full sm:w-44" aria-label={label}>
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
