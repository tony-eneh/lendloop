import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { firstName, requireOwnTool, requireUser } from "./lib/auth";
import { assertUsableImage, imageUrl } from "./lib/images";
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
 * Public landing page list. Deliberately returns only name, category and photo
 * of tools that are not lent out today: no ids, owners or descriptions.
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").order("desc").take(100);
    const result: { name: string; category: Doc<"tools">["category"]; imageUrl: string | null }[] = [];
    for (const tool of tools) {
      const { onLoanUntil } = await availabilityFor(ctx, tool._id);
      if (!onLoanUntil) {
        result.push({ name: tool.name, category: tool.category, imageUrl: await imageUrl(ctx, tool) });
      }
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
          imageUrl: await imageUrl(ctx, tool),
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
      tools.map(async (tool) => ({
        ...tool,
        imageUrl: await imageUrl(ctx, tool),
        ...(await availabilityFor(ctx, tool._id)),
      })),
    );
  },
});

/** Short-lived URL the browser POSTs a photo to. Signed-in users only. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: { ...toolFields, imageId: v.optional(v.id("_storage")) },
  handler: async (ctx, { imageId, ...fields }) => {
    const user = await requireUser(ctx);
    if (imageId) await assertUsableImage(ctx, imageId);
    return await ctx.db.insert("tools", {
      ...fields,
      ...cleanToolInput(fields),
      ownerId: user._id,
      ...(imageId ? { imageId } : {}),
    });
  },
});

/** imageId: omit to keep the current photo, null to remove it, an id to replace it. */
export const update = mutation({
  args: {
    toolId: v.id("tools"),
    ...toolFields,
    imageId: v.optional(v.union(v.id("_storage"), v.null())),
  },
  handler: async (ctx, { toolId, imageId, ...fields }) => {
    const user = await requireUser(ctx);
    const tool = await requireOwnTool(ctx, user, toolId);
    const patch: Partial<Doc<"tools">> = { ...fields, ...cleanToolInput(fields) };
    if (imageId !== undefined && imageId !== tool.imageId) {
      if (imageId) await assertUsableImage(ctx, imageId, toolId);
      if (tool.imageId) await ctx.storage.delete(tool.imageId);
      patch.imageId = imageId ?? undefined;
    }
    await ctx.db.patch(toolId, patch);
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
