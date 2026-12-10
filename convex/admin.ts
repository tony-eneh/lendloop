import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { memberSearchText, requireAdmin } from "./lib/auth";
import { todayIso } from "./lib/dates";
import { imageUrl } from "./lib/images";
import { availabilityFor, deleteTool } from "./lib/loans";
import { describeLoan } from "./loans";
import { categoryValidator, loanStatusValidator } from "./schema";

/*
 * Admin console. Every function starts with requireAdmin: the sidebar in the UI
 * only hides links. Lists are paginated server-side (cursor based) and filtered
 * with indexes or search indexes, so they stay cheap as the tables grow.
 */

const COUNT_CAP = 1000;
const count = async (q: { take: (n: number) => Promise<unknown[]> }) => (await q.take(COUNT_CAP)).length;

/** Headline numbers for the overview page (each capped at 1000). */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const today = todayIso();
    const weekAgo = Date.now() - 7 * 86_400_000;
    const [members, listings, requested, active, overdue, failures] = await Promise.all([
      count(ctx.db.query("users")),
      count(ctx.db.query("tools")),
      count(ctx.db.query("loans").withIndex("by_status", (q) => q.eq("status", "requested"))),
      count(ctx.db.query("loans").withIndex("by_status", (q) => q.eq("status", "approved"))),
      count(
        ctx.db.query("loans").withIndex("by_status_endDate", (q) => q.eq("status", "approved").lt("endDate", today)),
      ),
      count(
        ctx.db
          .query("automationEvents")
          .withIndex("by_status", (q) => q.eq("status", "failed").gte("createdAt", weekAgo)),
      ),
    ]);
    return { members, listings, requested, active, overdue, failures, cap: COUNT_CAP };
  },
});

const memberRow = ({ _id, _creationTime, name, email, role, trustedLender }: Doc<"users">) => ({
  _id,
  _creationTime,
  name,
  email,
  role,
  trustedLender,
});

/** Members, newest first; search matches name or email. */
export const members = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    role: v.optional(v.union(v.literal("admin"), v.literal("user"))),
    trusted: v.optional(v.boolean()),
  },
  handler: async (ctx, { paginationOpts, search, role, trusted }) => {
    await requireAdmin(ctx);
    const text = search?.trim().toLowerCase();
    const result = text
      ? await ctx.db
          .query("users")
          .withSearchIndex("search_members", (q) => {
            let s = q.search("searchText", text);
            if (role) s = s.eq("role", role);
            if (trusted !== undefined) s = s.eq("trustedLender", trusted);
            return s;
          })
          .paginate(paginationOpts)
      : await ctx.db
          .query("users")
          .order("desc")
          .filter((q) =>
            q.and(
              role ? q.eq(q.field("role"), role) : true,
              trusted !== undefined ? q.eq(q.field("trustedLender"), trusted) : true,
            ),
          )
          .paginate(paginationOpts);
    return { ...result, page: result.page.map(memberRow) };
  },
});

/** Every listing with owner and availability; search matches the tool name. */
export const listings = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, { paginationOpts, search, category }) => {
    await requireAdmin(ctx);
    const text = search?.trim();
    const result = text
      ? await ctx.db
          .query("tools")
          .withSearchIndex("search_name", (q) => {
            const s = q.search("name", text);
            return category ? s.eq("category", category) : s;
          })
          .paginate(paginationOpts)
      : category
        ? await ctx.db
            .query("tools")
            .withIndex("by_category", (q) => q.eq("category", category))
            .order("desc")
            .paginate(paginationOpts)
        : await ctx.db.query("tools").order("desc").paginate(paginationOpts);

    const page = await Promise.all(
      result.page.map(async (tool) => {
        const owner = await ctx.db.get(tool.ownerId);
        const { onLoanUntil } = await availabilityFor(ctx, tool._id);
        return {
          _id: tool._id,
          _creationTime: tool._creationTime,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          imageUrl: await imageUrl(ctx, tool),
          ownerName: owner?.name ?? "Unknown",
          ownerTrusted: owner?.trustedLender ?? false,
          onLoanUntil,
        };
      }),
    );
    return { ...result, page };
  },
});

async function loanRow(ctx: QueryCtx, loan: Doc<"loans">, adminId: Doc<"users">["_id"]) {
  const [described, borrower, lender] = await Promise.all([
    describeLoan(ctx, loan, adminId),
    ctx.db.get(loan.borrowerId),
    ctx.db.get(loan.lenderId),
  ]);
  return { ...described, borrowerName: borrower?.name ?? "Unknown", lenderName: lender?.name ?? "Unknown" };
}

/** All loans newest first, one status, or only overdue loans (oldest due date first). */
export const loans = query({
  args: {
    paginationOpts: paginationOptsValidator,
    status: v.optional(loanStatusValidator),
    overdueOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, { paginationOpts, status, overdueOnly }) => {
    const admin = await requireAdmin(ctx);
    const result = overdueOnly
      ? await ctx.db
          .query("loans")
          .withIndex("by_status_endDate", (q) => q.eq("status", "approved").lt("endDate", todayIso()))
          .paginate(paginationOpts)
      : status
        ? await ctx.db
            .query("loans")
            .withIndex("by_status", (q) => q.eq("status", status))
            .order("desc")
            .paginate(paginationOpts)
        : await ctx.db.query("loans").order("desc").paginate(paginationOpts);
    return { ...result, page: await Promise.all(result.page.map((loan) => loanRow(ctx, loan, admin._id))) };
  },
});

const automationKind = v.union(
  v.literal("request_notification"),
  v.literal("overdue_reminder"),
  v.literal("failure"),
);

/** Automation log, newest first, including n8n workflow failures. */
export const automation = query({
  args: {
    paginationOpts: paginationOptsValidator,
    kind: v.optional(automationKind),
    status: v.optional(v.union(v.literal("sent"), v.literal("failed"))),
  },
  handler: async (ctx, { paginationOpts, kind, status }) => {
    await requireAdmin(ctx);
    const events = ctx.db.query("automationEvents");
    const filtered =
      kind && status
        ? events.withIndex("by_kind_status", (q) => q.eq("kind", kind).eq("status", status))
        : kind
          ? events.withIndex("by_kind", (q) => q.eq("kind", kind))
          : status
            ? events.withIndex("by_status", (q) => q.eq("status", status))
            : events;
    const result = await filtered.order("desc").paginate(paginationOpts);
    const page = await Promise.all(
      result.page.map(async (event) => {
        const loan = event.loanId ? await ctx.db.get(event.loanId) : null;
        const tool = loan ? await ctx.db.get(loan.toolId) : null;
        return { ...event, toolName: tool?.name ?? null };
      }),
    );
    return { ...result, page };
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get(userId))) throw new ConvexError("User not found.");
    await ctx.db.patch(userId, { trustedLender: trusted });
  },
});

export const removeTool = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Tool not found.");
    await deleteTool(ctx, tool);
  },
});

/**
 * Grants or revokes admin. Internal only: callable from the Convex dashboard or CLI,
 * never from a browser. Example:
 *   npx convex run admin:setRole '{"email":"you@example.com","role":"admin"}'
 */
export const setRole = internalMutation({
  args: { email: v.string(), role: v.union(v.literal("admin"), v.literal("user")) },
  handler: async (ctx, { email, role }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!user) throw new ConvexError(`No user with email ${email}. Sign in once first.`);
    await ctx.db.patch(user._id, { role });
    return { userId: user._id, role };
  },
});

/** One-off: fills searchText for members created before it existed. */
export const backfillMemberSearch = internalMutation({
  args: {},
  handler: async (ctx) => {
    let updated = 0;
    for (const user of await ctx.db.query("users").collect()) {
      const searchText = memberSearchText(user.name, user.email);
      if (user.searchText !== searchText) {
        await ctx.db.patch(user._id, { searchText });
        updated++;
      }
    }
    return { updated };
  },
});
