
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Create a new customer conversation.
export const createConversation = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    subject: v.string(),
    customerName: v.string(),
    customerEmail: v.string(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      throw new Error("You are not a workspace member.");
    }

    const subject = args.subject.trim();
    const customerName = args.customerName.trim();
    const customerEmail = args.customerEmail.trim().toLowerCase();

    if (!subject || subject.length > 150) {
      throw new Error("Subject must contain 1–150 characters.");
    }

    if (!customerName || customerName.length > 100) {
      throw new Error("Invalid customer name.");
    }

    if (
      customerEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
    ) {
      throw new Error("Please provide a valid customer email.");
    }

    const now = Date.now();

    const conversationId = await ctx.db.insert("conversations", {
      workspaceId: args.workspaceId,
      subject,
      customerName,
      customerEmail,
      status: "open",
      priority: "medium",
      createdAt: now,
      updatedAt: now,
    });

    return conversationId;
  },
});


// Get all conversations belonging to a workspace.
export const getWorkspaceConversations = query({
  args: {
    workspaceId: v.id("workspaces"),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      throw new Error("You are not a workspace member.");
    }

    return await ctx.db
      .query("conversations")
      .withIndex("by_workspace_and_updated_at", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .order("desc")
      .collect();
  },
});


// Get one conversation by ID.
export const getConversationById = query({
  args: {
    conversationId: v.id("conversations"),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    const conversation = await ctx.db.get(args.conversationId);

    if (!conversation) {
      return null;
    }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", conversation.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      throw new Error("You cannot access this conversation.");
    }

    return conversation;
  },
});


// Update conversation status.
export const updateConversationStatus = mutation({
  args: {
    conversationId: v.id("conversations"),
    status: v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("resolved")
    ),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    const conversation = await ctx.db.get(args.conversationId);

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", conversation.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      throw new Error("You cannot update this conversation.");
    }

    await ctx.db.patch(args.conversationId, {
      status: args.status,
      updatedAt: Date.now(),
    });

    return { success: true };
  },
});


// Update conversation priority.
export const updateConversationPriority = mutation({
  args: {
    conversationId: v.id("conversations"),
    priority: v.union(
      v.literal("low"),
      v.literal("medium"),
      v.literal("high")
    ),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    const conversation = await ctx.db.get(args.conversationId);

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", conversation.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      throw new Error("You cannot update this conversation.");
    }

    await ctx.db.patch(args.conversationId, {
      priority: args.priority,
      updatedAt: Date.now(),
    });

    return { success: true };
  },
});
