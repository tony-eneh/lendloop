import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { CATEGORIES, CONDITIONS, LOAN_STATUSES } from "./lib/constants";

const literals = <T extends string>(values: readonly T[]) =>
  v.union(...values.map((value) => v.literal(value)));

export const categoryValidator = literals(CATEGORIES);
export const conditionValidator = literals(CONDITIONS);
export const loanStatusValidator = literals(LOAN_STATUSES);

export default defineSchema({
  users: defineTable({
    // Clerk identity (issuer + subject), set server-side from the verified JWT.
    tokenIdentifier: v.string(),
    name: v.string(),
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    trustedLender: v.boolean(),
    // "name email", lowercased: lets admins search members by either.
    searchText: v.optional(v.string()),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"])
    .searchIndex("search_members", { searchField: "searchText", filterFields: ["role", "trustedLender"] }),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    // Optional photo in Convex file storage. Validated when attached (lib/images.ts).
    imageId: v.optional(v.id("_storage")),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"])
    .index("by_image", ["imageId"])
    .searchIndex("search_name", { searchField: "name", filterFields: ["category"] }),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"),
    // ISO calendar dates (YYYY-MM-DD), inclusive on both ends.
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatusValidator,
    updatedAt: v.number(),
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_status_endDate", ["status", "endDate"])
    .index("by_status", ["status"]),

  // Everything the automation layer did, shown per loan in the UI.
  automationEvents: defineTable({
    loanId: v.optional(v.id("loans")),
    kind: v.union(
      v.literal("request_notification"),
      v.literal("overdue_reminder"),
      v.literal("failure"),
    ),
    status: v.union(v.literal("sent"), v.literal("failed")),
    // Unique per logical event so retried write-backs are no-ops.
    idempotencyKey: v.string(),
    detail: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_idempotency_key", ["idempotencyKey"])
    .index("by_loan", ["loanId", "createdAt"])
    .index("by_kind", ["kind", "createdAt"])
    .index("by_status", ["status", "createdAt"])
    .index("by_kind_status", ["kind", "status", "createdAt"]),

  // Outbound webhook deliveries to n8n, one row per event, retried with backoff.
  webhookDeliveries: defineTable({
    loanId: v.id("loans"),
    eventType: v.string(),
    // Minimal payload, frozen at enqueue time so every retry sends the same body.
    payload: v.object({
      loanId: v.string(),
      toolName: v.string(),
      status: loanStatusValidator,
      startDate: v.string(),
      endDate: v.string(),
      recipient: v.object({ firstName: v.string(), email: v.string() }),
    }),
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("failed"),
    ),
    attempts: v.number(),
    lastError: v.optional(v.string()),
  }).index("by_loan", ["loanId"]),
});
