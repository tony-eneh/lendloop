"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { categoryLabel } from "@/lib/format";
import { CategoryIcon } from "./category";
import { ToolVisual } from "./ToolVisual";
import { ToolboxArt } from "./illustrations";
import { Badge, Empty, Loading } from "./ui";

/** Read-only list for signed-out visitors: name and category only. */
export function PublicToolList() {
  const tools = useQuery(api.tools.listPublic);
  if (tools === undefined) return <Loading />;
  if (tools.length === 0) {
    return (
      <Empty art={<ToolboxArt />} title="The board is empty">
        No tools listed yet. Sign in and be the first to lend one.
      </Empty>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool, i) => (
        <li
          key={`${tool.name}-${i}`}
          className="flex items-center gap-3 rounded-lg border border-stone-200 bg-white p-2 pr-4"
        >
          <ToolVisual category={tool.category} name={tool.name} imageUrl={tool.imageUrl} className="h-12 w-12 shrink-0 rounded-md" />
          <span className="flex-1 font-medium">{tool.name}</span>
          <Badge>
            <CategoryIcon category={tool.category} className="mr-1 h-3 w-3" />
            {categoryLabel(tool.category)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
