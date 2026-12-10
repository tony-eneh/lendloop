import { internalMutation } from "./_generated/server";

export const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes uploads that never got attached to a tool (abandoned forms, rejected
 * files) once they are a day old. Runs daily from crons.ts.
 */
export const sweepOrphans = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - ORPHAN_AGE_MS;
    const files = await ctx.db.system.query("_storage").take(500);
    let deleted = 0;
    for (const file of files) {
      if (file._creationTime > cutoff) continue;
      const used = await ctx.db
        .query("tools")
        .withIndex("by_image", (q) => q.eq("imageId", file._id))
        .first();
      if (!used) {
        await ctx.storage.delete(file._id);
        deleted++;
      }
    }
    return { deleted };
  },
});
