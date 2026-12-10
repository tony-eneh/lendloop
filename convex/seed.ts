import { internalMutation } from "./_generated/server";
import { memberSearchText } from "./lib/auth";
import { todayIso } from "./lib/dates";

const shift = (days: number) => todayIso(Date.now() + days * 86_400_000);

/**
 * Demo data for local development, including one overdue loan so the n8n reminder
 * workflow has something to do. Internal only: `npx convex run seed:demo`.
 * Seeded users cannot sign in; sign in yourself to lend and borrow alongside them.
 */
export const demo = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", "seed|alice"))
      .unique();
    if (existing) return "Already seeded";

    const user = (key: string, name: string, trustedLender = false) =>
      ctx.db.insert("users", {
        tokenIdentifier: `seed|${key}`,
        name,
        email: `${key}@example.com`,
        searchText: memberSearchText(name, `${key}@example.com`),
        role: "user",
        trustedLender,
      });
    const alice = await user("alice", "Alice Moreno", true);
    const bob = await user("bob", "Bob Okafor");
    const carol = await user("carol", "Carol Smith");

    const tool = (ownerId: typeof alice, name: string, category: "power_tools" | "garden" | "kitchen" | "camping", description: string) =>
      ctx.db.insert("tools", { ownerId, name, category, condition: "good", description });
    const drill = await tool(alice, "Cordless drill", "power_tools", "18V, two batteries, bits included.");
    await tool(alice, "Hedge trimmer", "garden", "Electric, 50 cm blade.");
    const tent = await tool(carol, "4-person tent", "camping", "Pop-up, fits in a car boot.");
    await tool(carol, "Stand mixer", "kitchen", "Comes with dough hook and whisk.");
    await tool(bob, "Pressure washer", "power_tools", "Great for patios.");

    const loan = (toolId: typeof drill, borrowerId: typeof alice, lenderId: typeof alice, from: number, to: number, status: "requested" | "approved") =>
      ctx.db.insert("loans", { toolId, borrowerId, lenderId, startDate: shift(from), endDate: shift(to), status, updatedAt: Date.now() });
    await loan(drill, bob, alice, -6, -2, "approved"); // overdue
    await loan(tent, alice, carol, 3, 5, "requested");
    return "Seeded 3 users, 5 tools and 2 loans (1 overdue)";
  },
});
