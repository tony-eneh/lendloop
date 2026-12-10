"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORIES, type Category } from "@/convex/lib/constants";
import { Badge, Button, Card, Empty, ErrorText, Loading, PageHeader, inputClass } from "@/components/ui";
import { CategoryIcon } from "@/components/category";
import { ToolVisual } from "@/components/ToolVisual";
import { SearchArt } from "@/components/illustrations";
import { errorMessage } from "@/lib/errors";
import { Send, ShieldCheck } from "lucide-react";
import { categoryLabel, formatDate, formatRange, todayIso } from "@/lib/format";

export default function BrowsePage() {
  const [category, setCategory] = useState<Category | undefined>();
  const tools = useQuery(api.tools.list, { category });

  return (
    <>
      <PageHeader title="Browse tools" subtitle="Everything your neighbors are happy to lend." />
      <div className="mb-6 flex flex-wrap gap-2">
        {[undefined, ...CATEGORIES].map((value) => (
          <button
            key={value ?? "all"}
            onClick={() => setCategory(value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ${
              category === value
                ? "bg-brand-600 text-white ring-brand-600"
                : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-100"
            }`}
          >
            {value && <CategoryIcon category={value} className={`h-3.5 w-3.5 ${category === value ? "!text-white" : ""}`} />}
            {value ? categoryLabel(value) : "All"}
          </button>
        ))}
      </div>

      {tools === undefined ? (
        <Loading />
      ) : tools.length === 0 ? (
        <Empty art={<SearchArt />} title="Nothing here yet">
          {category
            ? `No one has listed anything under ${categoryLabel(category)}. Try another category.`
            : "No tools have been listed yet. Be the first from My listings."}
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tools.map((tool) => (
            <Card key={tool._id}>
              <ToolVisual category={tool.category} name={tool.name} imageUrl={tool.imageUrl} className="-mx-4 -mt-4 mb-4 h-40 w-[calc(100%+2rem)] max-w-none" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium">{tool.name}</h3>
                  <p className="text-xs text-stone-500">
                    {categoryLabel(tool.category)} · {tool.condition} condition
                  </p>
                </div>
                {tool.onLoanUntil ? (
                  <Badge tone="amber">On loan until {formatDate(tool.onLoanUntil)}</Badge>
                ) : (
                  <Badge tone="green">Available</Badge>
                )}
              </div>
              {tool.description && <p className="mt-2 text-sm text-stone-600">{tool.description}</p>}
              <p className="mt-3 flex items-center gap-2 text-xs text-stone-500">
                Lent by {tool.isMine ? "you" : tool.ownerFirstName}
                {tool.ownerTrusted && (
                  <Badge tone="green">
                    <ShieldCheck aria-hidden className="mr-1 h-3 w-3" />
                    Trusted Lender
                  </Badge>
                )}
              </p>
              {tool.bookings.length > 0 && (
                <p className="mt-1 text-xs text-stone-500">
                  Booked: {tool.bookings.map((b) => formatRange(b.startDate, b.endDate)).join(", ")}
                </p>
              )}
              {!tool.isMine && <RequestForm toolId={tool._id} />}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function RequestForm({ toolId }: { toolId: Id<"tools"> }) {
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
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return <p className="mt-4 text-sm text-emerald-700">Request sent. Track it under My requests.</p>;
  }
  return (
    <form onSubmit={submit} className="mt-4 space-y-2 border-t border-stone-100 pt-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-stone-500">
          From
          <input
            type="date"
            required
            min={today}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="text-xs text-stone-500">
          To
          <input
            type="date"
            required
            min={startDate}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <Button type="submit" disabled={busy}>
          <Send aria-hidden />
          Request to borrow
        </Button>
      </div>
      <ErrorText message={error} />
    </form>
  );
}
