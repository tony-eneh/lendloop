/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import schema from "../convex/schema";

export const modules = import.meta.glob("../convex/**/*.ts");
export type TestConvex = ReturnType<typeof setup>;

export function setup() {
  return convexTest(schema, modules);
}

/** Signs in a user and creates their row via the same store mutation the app uses. */
export async function signIn(t: TestConvex, name: string) {
  const subject = name.toLowerCase().replace(/\s+/g, "-");
  const as = t.withIdentity({ subject, name, email: `${subject}@example.com` });
  const userId = await as.mutation(api.users.store, {});
  return { as, userId, email: `${subject}@example.com` };
}

export async function makeAdmin(t: TestConvex, name = "Ada Admin") {
  const admin = await signIn(t, name);
  await t.mutation(internal.admin.setRole, { email: admin.email, role: "admin" });
  return admin;
}

export function addDays(days: number, from = new Date()): string {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const drill = {
  name: "Cordless drill",
  category: "power_tools" as const,
  condition: "good" as const,
  description: "18V with two batteries",
};

/** Inserts a loan directly, e.g. to create states (past dates) the API rightly forbids. */
export async function insertLoan(
  t: TestConvex,
  loan: {
    toolId: Id<"tools">;
    borrowerId: Id<"users">;
    lenderId: Id<"users">;
    startDate: string;
    endDate: string;
    status: "requested" | "approved" | "declined" | "cancelled" | "returned";
  },
) {
  return await t.run((ctx) => ctx.db.insert("loans", { ...loan, updatedAt: Date.now() }));
}
