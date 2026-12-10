import { ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, memberSearchText } from "./lib/auth";

/**
 * Creates or refreshes the caller's user row from their verified Clerk token.
 * New users always start as role "user": admin is granted only server-side.
 */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("You must be signed in.");

    // Needs the name/email claims on the Clerk token (see README, "Connect Clerk").
    const name = identity.name?.trim() || identity.givenName || identity.nickname || "Neighbor";
    const email = identity.email ?? "";
    const searchText = memberSearchText(name, email);
    const existing = await getCurrentUser(ctx);
    if (existing) {
      if (existing.name !== name || existing.email !== email || existing.searchText !== searchText) {
        await ctx.db.patch(existing._id, { name, email, searchText });
      }
      return existing._id;
    }
    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name,
      email,
      searchText,
      role: "user",
      trustedLender: false,
    });
  },
});

/** The signed-in user's own profile (or null). Used by the UI for nav and role display. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    return {
      _id: user._id,
      name: user.name,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});
