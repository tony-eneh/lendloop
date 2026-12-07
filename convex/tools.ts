import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { firstName, requireOwnTool, requireUser } from "./lib/auth";
import { availabilityFor, deleteTool } from "./lib/loans";
import { categoryValidator, conditionValidator } from "./schema";

const toolFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

function cleanToolInput(input: { name: string; description: string }) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80) {
    throw new ConvexError("Name must be between 2 and 80 characters.");
  }
  if (description.length > 500) {
    throw new ConvexError("Description must be 500 characters or fewer.");
  }
  return { name, description };
}

/**
 * Public landing page list. Deliberately returns only name and category of
 * tools that are not lent out today: no ids, owners or descriptions.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").order("desc").take(100);
    const result: { name: string; category: Doc<"tools">["category"] }[] = [];
    for (const tool of tools) {
      const { onLoanUntil } = await availabilityFor(ctx, tool._id);
      if (!onLoanUntil) result.push({ name: tool.name, category: tool.category });
    }
    return result;
  },
});

/** All tools with availability, optionally filtered by category. Signed-in users only. */
export const list = query({
  args: { category: v.optional(categoryValidator) },
  handler: async (ctx, { category }) => {
    const user = await requireUser(ctx);
    const tools = category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", category))
          .order("desc")
          .collect()
      : await ctx.db.query("tools").order("desc").collect();

    return await Promise.all(
      tools.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        return {
          ...tool,
          ownerFirstName: owner ? firstName(owner.name) : "Unknown",
          ownerTrusted: owner?.trustedLender ?? false,
          isMine: tool.ownerId === user._id,
          ...(await availabilityFor(ctx, tool._id)),
        };
      }),
    );
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .collect();
    return await Promise.all(
      tools.map(async (tool) => ({ ...tool, ...(await availabilityFor(ctx, tool._id)) })),
    );
  },
});

export const create = mutation({
  args: toolFields,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    return await ctx.db.insert("tools", {
      ...args,
      ...cleanToolInput(args),
      ownerId: user._id,
    });
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, { toolId, ...fields }) => {
    const user = await requireUser(ctx);
    await requireOwnTool(ctx, user, toolId);
    await ctx.db.patch(toolId, { ...fields, ...cleanToolInput(fields) });
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const user = await requireUser(ctx);
    const tool = await requireOwnTool(ctx, user, toolId);
    await deleteTool(ctx, tool);
  },
});
