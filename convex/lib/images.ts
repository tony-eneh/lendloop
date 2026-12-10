import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "./constants";

/**
 * Checks an uploaded file before it is attached to a tool: it must exist, be a
 * JPEG, PNG or WebP of at most 5 MB, and not already belong to another listing
 * (otherwise a user could attach, and later delete, someone else's photo).
 * Rejected files are not deleted here because a throwing mutation rolls back its
 * deletes too; the daily sweep in images.ts removes them.
 */
export async function assertUsableImage(ctx: MutationCtx, imageId: Id<"_storage">, toolId?: Id<"tools">) {
  const file = await ctx.db.system.get(imageId);
  if (!file) throw new ConvexError("Photo upload not found. Please upload it again.");
  const owner = await ctx.db
    .query("tools")
    .withIndex("by_image", (q) => q.eq("imageId", imageId))
    .first();
  if (owner && owner._id !== toolId) throw new ConvexError("That photo belongs to another listing.");
  if (!(IMAGE_TYPES as readonly string[]).includes(file.contentType ?? "")) {
    throw new ConvexError("Photos must be JPEG, PNG or WebP images.");
  }
  if (file.size > MAX_IMAGE_BYTES) throw new ConvexError("Photos must be 5 MB or smaller.");
}

export async function imageUrl(ctx: QueryCtx, tool: Pick<Doc<"tools">, "imageId">) {
  return tool.imageId ? await ctx.storage.getUrl(tool.imageId) : null;
}
