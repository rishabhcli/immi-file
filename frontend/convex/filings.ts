import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const create = mutation({
  args: {
    userId: v.id("users"),
    type: v.union(
      v.literal("H-1B"),
      v.literal("H-4"),
      v.literal("I-130"),
      v.literal("I-485"),
      v.literal("I-765"),
      v.literal("I-131")
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const filingId = await ctx.db.insert("filings", {
      userId: args.userId,
      type: args.type,
      status: "draft",
      progress: 0,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("activityLog", {
      userId: args.userId,
      filingId,
      action: "filing_created",
      detail: `Created ${args.type} filing`,
      timestamp: now,
    });

    return filingId;
  },
});

export const listByUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("filings")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

export const get = query({
  args: { filingId: v.id("filings") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.filingId);
  },
});

export const updateProgress = mutation({
  args: {
    filingId: v.id("filings"),
    progress: v.number(),
    lastAgentAction: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.filingId, {
      progress: args.progress,
      lastAgentAction: args.lastAgentAction,
      updatedAt: Date.now(),
    });
  },
});

export const updateStatus = mutation({
  args: {
    filingId: v.id("filings"),
    status: v.union(
      v.literal("draft"),
      v.literal("in_progress"),
      v.literal("paused_mfa"),
      v.literal("paused_user"),
      v.literal("pending_review"),
      v.literal("pending_signature"),
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("review"),
      v.literal("submitted"),
      v.literal("error")
    ),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const update: Record<string, unknown> = {
      status: args.status,
      updatedAt: Date.now(),
    };
    if (args.errorMessage) update.errorMessage = args.errorMessage;
    await ctx.db.patch(args.filingId, update);
  },
});

export const updateFormData = mutation({
  args: {
    filingId: v.id("filings"),
    formData: v.any(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.filingId, {
      formData: args.formData,
      updatedAt: Date.now(),
    });
  },
});

export const setReviewData = mutation({
  args: {
    filingId: v.id("filings"),
    reviewData: v.any(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.filingId, {
      reviewData: args.reviewData,
      status: "pending_review",
      updatedAt: Date.now(),
    });
  },
});

export const getStatus = query({
  args: { filingId: v.id("filings") },
  handler: async (ctx, args) => {
    const filing = await ctx.db.get(args.filingId);
    if (!filing) return null;
    return {
      status: filing.status,
      progress: filing.progress,
      lastAgentAction: filing.lastAgentAction,
      reviewData: filing.reviewData,
    };
  },
});
