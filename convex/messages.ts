
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Send a message as an authenticated support agent.
export const sendAgentMessage = mutation({
  args: {
    conversationId: v.id("conversations"),
    content: v.string(),
  },

  handler: async (ctx, args) => {
    // 1. Verify authentication.
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    // 2. Find authenticated user.
    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    // 3. Verify conversation.
    const conversation = await ctx.db.get(args.conversationId);

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    // 4. Verify workspace membership.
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

    // 5. Validate message.
    const content = args.content.trim();

    if (!content) {
      throw new Error("Message cannot be empty.");
    }

    if (content.length > 5000) {
      throw new Error("Message cannot exceed 5000 characters.");
    }

    // 6. Insert message.
    const now = Date.now();

    const messageId = await ctx.db.insert("messages", {
      conversationId: args.conversationId,
      senderType: "agent",
      senderId: user._id,
      content,
      createdAt: now,
    });

    // 7. Update conversation activity.
    await ctx.db.patch(args.conversationId, {
      updatedAt: now,
    });

    return messageId;
  },
});


// Retrieve the latest 100 messages in a conversation.
export const getConversationMessages = query({
  args: {
    conversationId: v.id("conversations"),
  },

  handler: async (ctx, args) => {
    // 1. Verify authentication.
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    // 2. Find authenticated user.
    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    // 3. Verify conversation.
    const conversation = await ctx.db.get(args.conversationId);

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    // 4. Verify workspace membership.
    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", conversation.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      throw new Error("You cannot access these messages.");
    }

    // 5. Retrieve latest 100 messages.
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation_and_created_at", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("desc")
      .take(100);

    // Return chronological order.
    return messages.reverse();
  },
});
