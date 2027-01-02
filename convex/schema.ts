
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // User profiles synchronized with Clerk
  users: defineTable({
    clerkId: v.string(),
    tokenIdentifier: v.string(),
    name: v.string(),
    email: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_token_identifier", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  // Organizations / workspaces
  workspaces: defineTable({
    name: v.string(),
    slug: v.string(),
    createdBy: v.id("users"),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_creator", ["createdBy"]),

  // User-to-workspace relationships
  workspaceMembers: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.id("users"),
    role: v.union(
      v.literal("owner"),
      v.literal("admin"),
      v.literal("member")
    ),
    joinedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_user", ["workspaceId", "userId"]),

  // Workspace invitations
  workspaceInvitations: defineTable({
    workspaceId: v.id("workspaces"),
    email: v.string(),

    role: v.union(
      v.literal("admin"),
      v.literal("member")
    ),

    invitedBy: v.id("users"),

    tokenHash: v.string(),

    status: v.union(
      v.literal("pending"),
      v.literal("accepted"),
      v.literal("expired"),
      v.literal("revoked")
    ),

    createdAt: v.number(),
    expiresAt: v.number(),
    acceptedAt: v.optional(v.number()),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_email", ["email"])
    .index("by_token_hash", ["tokenHash"])
    .index("by_workspace_and_email", ["workspaceId", "email"]),
// });


  // Customer support conversations
  conversations: defineTable({
    workspaceId: v.id("workspaces"),
    subject: v.string(),
    customerName: v.string(),
    customerEmail: v.string(),

    status: v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("resolved")
    ),

    priority: v.union(
      v.literal("low"),
      v.literal("medium"),
      v.literal("high")
    ),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_status", ["workspaceId", "status"])
    .index("by_workspace_and_updated_at", [
      "workspaceId",
      "updatedAt",
    ]),

  // Messages belonging to conversations
  messages: defineTable({
    conversationId: v.id("conversations"),

    senderType: v.union(
      v.literal("customer"),
      v.literal("agent")
    ),

    senderId: v.optional(v.id("users")),
    content: v.string(),
    createdAt: v.number(),
  })
    .index("by_conversation", ["conversationId"])
    .index("by_conversation_and_created_at", [
      "conversationId",
      "createdAt",
    ]),
  });
