"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { categoryLabel } from "@/lib/format";
import { CategoryIcon } from "./category";
import { Empty, Loading } from "./common";
import { Stagger } from "./motion";
import { ToolboxArt } from "./illustrations";
import { ToolVisual } from "./ToolVisual";
import { Badge } from "./ui/badge";

/** Read-only list for signed-out visitors: name and category only (category icon, no photo). */
export function PublicToolList() {
  const tools = useQuery(api.tools.listPublic);
  if (tools === undefined) return <Loading rows={2} />;
  if (tools.length === 0) {
    return (
      <Empty art={<ToolboxArt />} title="The board is empty">
        No tools listed yet. Sign in and be the first to lend one.
      </Empty>
    );
  }

  return (
    <Stagger as="ul" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool, i) => (
        <li key={`${tool.name}-${i}`} className="flex items-center gap-3 rounded-xl border bg-card p-2 pr-4">
          <ToolVisual category={tool.category} name={tool.name} className="size-12 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-medium leading-tight break-words">{tool.name}</p>
            <Badge variant="secondary">
              <CategoryIcon category={tool.category} />
              {categoryLabel(tool.category)}
            </Badge>
          </div>
        </li>
      ))}
    </Stagger>
  );
}
