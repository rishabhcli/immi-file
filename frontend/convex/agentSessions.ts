import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const stepValidator = v.object({
  name: v.string(),
  status: v.union(
    v.literal("pending"),
    v.literal("in_progress"),
    v.literal("completed"),
    v.literal("failed")
  ),
  detail: v.optional(v.string()),
  timestamp: v.optional(v.number()),
});

export const create = mutation({
  args: {
    filingId: v.id("filings"),
    userId: v.id("users"),
    steps: v.array(stepValidator),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const sessionId = await ctx.db.insert("agentSessions", {
      filingId: args.filingId,
      userId: args.userId,
      status: "active",
      currentStep: args.steps[0]?.name ?? "initializing",
      steps: args.steps,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.patch(args.filingId, {
      agentSessionId: sessionId,
      status: "in_progress",
      updatedAt: now,
    });

    return sessionId;
  },
});

export const get = query({
  args: { sessionId: v.id("agentSessions") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.sessionId);
  },
});

export const getByFiling = query({
  args: { filingId: v.id("filings") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("agentSessions")
      .withIndex("by_filing", (q) => q.eq("filingId", args.filingId))
      .order("desc")
      .first();
  },
});

export const updateStep = mutation({
  args: {
    sessionId: v.id("agentSessions"),
    stepName: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("in_progress"),
      v.literal("completed"),
      v.literal("failed")
    ),
    detail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");

    const updatedSteps = session.steps.map((step) =>
      step.name === args.stepName
        ? {
            ...step,
            status: args.status,
            detail: args.detail ?? step.detail,
            timestamp: Date.now(),
          }
        : step
    );

    const nextStep =
      args.status === "completed"
        ? updatedSteps.find((s) => s.status === "pending")?.name ??
          "all_complete"
        : args.stepName;

    await ctx.db.patch(args.sessionId, {
      steps: updatedSteps,
      currentStep: nextStep,
      updatedAt: Date.now(),
    });

    // Update filing progress
    const completedCount = updatedSteps.filter(
      (s) => s.status === "completed"
    ).length;
    const progress = Math.round((completedCount / updatedSteps.length) * 100);

    await ctx.db.patch(session.filingId, {
      progress,
      lastAgentAction: `${args.stepName}: ${args.status}`,
      updatedAt: Date.now(),
    });
  },
});

export const updateSessionStatus = mutation({
  args: {
    sessionId: v.id("agentSessions"),
    status: v.union(
      v.literal("active"),
      v.literal("paused"),
      v.literal("completed"),
      v.literal("failed")
    ),
    laminarTraceId: v.optional(v.string()),
    browserSessionUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const update: Record<string, unknown> = {
      status: args.status,
      updatedAt: Date.now(),
    };
    if (args.laminarTraceId) update.laminarTraceId = args.laminarTraceId;
    if (args.browserSessionUrl)
      update.browserSessionUrl = args.browserSessionUrl;

    await ctx.db.patch(args.sessionId, update);
  },
});
