"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { categoryLabel } from "@/lib/format";
import { CategoryIcon } from "./category";
import { Badge, Empty, Loading } from "./ui";

/** Read-only list for signed-out visitors: name and category only. */
export function PublicToolList() {
  const tools = useQuery(api.tools.listPublic);
  if (tools === undefined) return <Loading />;
  if (tools.length === 0) return <Empty>No tools listed yet. Be the first to lend one.</Empty>;

  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool, i) => (
        <li
          key={`${tool.name}-${i}`}
          className="flex items-center justify-between rounded-lg border border-stone-200 bg-white px-4 py-3"
        >
          <span className="font-medium">{tool.name}</span>
          <Badge>
            <CategoryIcon category={tool.category} className="mr-1 h-3 w-3" />
            {categoryLabel(tool.category)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
