import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    preferredLanguage: v.string(),
    supermemoryContainerId: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_email", ["email"]),

  filings: defineTable({
    userId: v.id("users"),
    type: v.union(
      v.literal("H-1B"),
      v.literal("H-4"),
      v.literal("I-130"),
      v.literal("I-485"),
      v.literal("I-765"),
      v.literal("I-131")
    ),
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
    reviewData: v.optional(v.any()),
    progress: v.number(), // 0-100
    formData: v.optional(v.any()),
    agentSessionId: v.optional(v.string()),
    lastAgentAction: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_status", ["status"]),

  agentSessions: defineTable({
    filingId: v.id("filings"),
    userId: v.id("users"),
    status: v.union(
      v.literal("active"),
      v.literal("paused"),
      v.literal("completed"),
      v.literal("failed")
    ),
    currentStep: v.string(),
    steps: v.array(
      v.object({
        name: v.string(),
        status: v.union(
          v.literal("pending"),
          v.literal("in_progress"),
          v.literal("completed"),
          v.literal("failed")
        ),
        detail: v.optional(v.string()),
        timestamp: v.optional(v.number()),
      })
    ),
    laminarTraceId: v.optional(v.string()),
    browserSessionUrl: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_filing", ["filingId"])
    .index("by_user", ["userId"]),

  documents: defineTable({
    userId: v.id("users"),
    filingId: v.optional(v.id("filings")),
    name: v.string(),
    type: v.string(), // passport, i94, employment_letter, etc.
    storageId: v.optional(v.string()), // Convex file storage or MongoDB ref
    mongoDocId: v.optional(v.string()),
    extractedData: v.optional(v.any()),
    uploadedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_filing", ["filingId"]),

  activityLog: defineTable({
    userId: v.id("users"),
    filingId: v.optional(v.id("filings")),
    agentSessionId: v.optional(v.id("agentSessions")),
    action: v.string(),
    detail: v.string(),
    timestamp: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_filing", ["filingId"])
    .index("by_session", ["agentSessionId"]),

  emailNotifications: defineTable({
    userId: v.id("users"),
    filingId: v.optional(v.id("filings")),
    agentmailMessageId: v.optional(v.string()),
    type: v.union(
      v.literal("confirmation"),
      v.literal("status_update"),
      v.literal("deadline_reminder"),
      v.literal("document_received"),
      v.literal("review_request"),
      v.literal("signature_request")
    ),
    subject: v.string(),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed")
    ),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_filing", ["filingId"]),
});
