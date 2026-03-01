import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const add = mutation({
  args: {
    userId: v.id("users"),
    filingId: v.optional(v.id("filings")),
    agentSessionId: v.optional(v.id("agentSessions")),
    action: v.string(),
    detail: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("activityLog", {
      ...args,
      timestamp: Date.now(),
    });
  },
});

export const listByUser = query({
  args: {
    userId: v.id("users"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const logs = await ctx.db
      .query("activityLog")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(args.limit ?? 50);
    return logs;
  },
});

export const listByFiling = query({
  args: { filingId: v.id("filings") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("activityLog")
      .withIndex("by_filing", (q) => q.eq("filingId", args.filingId))
      .order("desc")
      .collect();
  },
});
