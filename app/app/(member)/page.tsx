"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES, type Category } from "@/convex/lib/constants";
import { CategoryIcon } from "@/components/category";
import { Empty, ErrorText, Loading, PageHeader, ToneBadge, TrustedBadge } from "@/components/common";
import { SearchArt } from "@/components/illustrations";
import { ToolVisual } from "@/components/ToolVisual";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/errors";
import { categoryLabel, formatDate, formatRange, todayIso } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function BrowsePage() {
  const [category, setCategory] = useState<Category | undefined>();
  const tools = useQuery(api.tools.list, { category });

  return (
    <>
      <PageHeader title="Browse tools" subtitle="Everything your neighbors are happy to lend." />
      {/* Scrolls sideways on phones instead of wrapping into several rows. */}
      <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[undefined, ...CATEGORIES].map((value) => {
          const active = category === value;
          return (
            <Button
              key={value ?? "all"}
              size="sm"
              variant={active ? "default" : "outline"}
              className="min-w-11 shrink-0 rounded-full"
              aria-pressed={active}
              onClick={() => setCategory(value)}
            >
              {value && <CategoryIcon category={value} className={cn("size-3.5", active && "!text-primary-foreground")} />}
              {value ? categoryLabel(value) : "All"}
            </Button>
          );
        })}
      </div>

      {tools === undefined ? (
        <Loading rows={4} />
      ) : tools.length === 0 ? (
        <Empty art={<SearchArt />} title="Nothing here yet">
          {category
            ? `No one has listed anything under ${categoryLabel(category)}. Try another category.`
            : "No tools have been listed yet. Be the first from My listings."}
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => (
            <Card key={tool._id} className="gap-0 py-0">
              <ToolVisual category={tool.category} name={tool.name} imageUrl={tool.imageUrl} className="h-40 w-full" />
              <CardContent className="space-y-2 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-medium">{tool.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {categoryLabel(tool.category)} · {tool.condition} condition
                    </p>
                  </div>
                  {tool.onLoanUntil ? (
                    <ToneBadge tone="amber" className="shrink-0">On loan until {formatDate(tool.onLoanUntil)}</ToneBadge>
                  ) : (
                    <ToneBadge tone="green" className="shrink-0">Available</ToneBadge>
                  )}
                </div>
                {tool.description && <p className="text-sm text-muted-foreground">{tool.description}</p>}
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  Lent by {tool.isMine ? "you" : tool.ownerFirstName}
                  {tool.ownerTrusted && <TrustedBadge />}
                </p>
                {tool.bookings.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Booked: {tool.bookings.map((b) => formatRange(b.startDate, b.endDate)).join(", ")}
                  </p>
                )}
                {!tool.isMine && <RequestForm toolId={tool._id} toolName={tool.name} />}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function RequestForm({ toolId, toolName }: { toolId: Id<"tools">; toolName: string }) {
  const request = useMutation(api.loans.request);
  const today = todayIso();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await request({ toolId, startDate, endDate });
      setSent(true);
      toast.success(`Request sent for ${toolName}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return <p className="animate-in border-t pt-3 text-sm text-emerald-700 duration-(--duration-base) fade-in-0">Request sent. Track it under My requests.</p>;
  }
  const id = `req-${toolId}`;
  return (
    <form onSubmit={submit} className="space-y-2 border-t pt-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-from`} className="text-xs text-muted-foreground">From</Label>
          <Input id={`${id}-from`} className="min-w-0" type="date" required min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-to`} className="text-xs text-muted-foreground">To</Label>
          <Input id={`${id}-to`} className="min-w-0" type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
        <Button type="submit" disabled={busy} className="col-span-2">
          <Send aria-hidden />
          Request to borrow
        </Button>
      </div>
      <ErrorText message={error} />
    </form>
  );
}
