
import { mutation, query } from "./_generated/server";

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthenticated: Please sign in first.");
    }

    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    const now = Date.now();

    const profile = {
      clerkId: identity.subject,
      tokenIdentifier: identity.tokenIdentifier,
      name: identity.name ?? "Echo AI User",
      ...(identity.email ? { email: identity.email } : {}),
      ...(identity.pictureUrl ? { imageUrl: identity.pictureUrl } : {}),
      updatedAt: now,
    };

    if (existingUser) {
      await ctx.db.patch(existingUser._id, profile);
      return existingUser._id;
    }

    return await ctx.db.insert("users", {
      ...profile,
      createdAt: now,
    });
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    return await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();
  },
});
