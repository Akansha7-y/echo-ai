
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Create a workspace and assign its creator as owner.
export const createWorkspace = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
  },

  handler: async (ctx, args) => {
    // 1. Verify authentication
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthenticated: Please sign in first.");
    }

    // 2. Find the existing user
    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found. Please sync your account first.");
    }

    // 3. Validate workspace details
    const name = args.name.trim();
    const slug = args.slug.trim().toLowerCase();

    if (!name) {
      throw new Error("Workspace name cannot be empty.");
    }

    if (name.length > 80) {
      throw new Error("Workspace name cannot exceed 80 characters.");
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(
        "Invalid workspace slug. Use lowercase letters, numbers, and hyphens."
      );
    }

    if (slug.length > 60) {
      throw new Error("Workspace slug cannot exceed 60 characters.");
    }

    // 4. Check whether the slug already exists
    const existingWorkspace = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();

    if (existingWorkspace) {
      throw new Error("This workspace URL is already taken.");
    }

    const now = Date.now();

    // 5. Create workspace
    const workspaceId = await ctx.db.insert("workspaces", {
      name,
      slug,
      createdBy: user._id,
      createdAt: now,
      updatedAt: now,
    });

    // 6. Automatically assign creator as owner
    await ctx.db.insert("workspaceMembers", {
      workspaceId,
      userId: user._id,
      role: "owner",
      joinedAt: now,
    });

    return workspaceId;
  },
});

// Retrieve all workspaces belonging to the authenticated user.
export const getMyWorkspaces = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return [];
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      return [];
    }

    const memberships = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();

    const workspaces = await Promise.all(
      memberships.map(async (membership) => {
        const workspace = await ctx.db.get(membership.workspaceId);

        if (!workspace) {
          return null;
        }

        return {
          ...workspace,
          role: membership.role,
          joinedAt: membership.joinedAt,
        };
      })
    );

    return workspaces.filter((workspace) => workspace !== null);
  },
});

// Retrieve a workspace only if the current user is a member.
export const getWorkspaceBySlug = query({
  args: {
    slug: v.string(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) {
      return null;
    }

    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();

    if (!workspace) {
      return null;
    }

    const membership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", workspace._id).eq("userId", user._id)
      )
      .unique();

    if (!membership) {
      return null;
    }

    return {
      ...workspace,
      role: membership.role,
      joinedAt: membership.joinedAt,
    };
  },
});


// Remove a workspace member. Only the workspace owner can perform this action.
export const removeWorkspaceMember = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    userId: v.id("users"),
  },

  handler: async (ctx, args) => {
    // Verify authentication.
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    // Find the current user.
    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!currentUser) {
      throw new Error("User profile not found.");
    }

    // Verify that the workspace exists.
    const workspace = await ctx.db.get(args.workspaceId);

    if (!workspace) {
      throw new Error("Workspace not found.");
    }

    // Verify the current user's workspace membership.
    const currentMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("userId", currentUser._id)
      )
      .unique();

    if (!currentMembership || currentMembership.role !== "owner") {
      throw new Error("Only the workspace owner can remove members.");
    }

    // Prevent removing yourself.
    if (args.userId === currentUser._id) {
      throw new Error("You cannot remove yourself from the workspace.");
    }

    // Find the target membership.
    const targetMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("userId", args.userId)
      )
      .unique();

    if (!targetMembership) {
      throw new Error("This user is not a member of the workspace.");
    }

    // Prevent removing another owner.
    if (targetMembership.role === "owner") {
      throw new Error("You cannot remove another workspace owner.");
    }

    // Remove workspace membership.
    await ctx.db.delete(targetMembership._id);

    return {
      success: true,
      removedUserId: args.userId,
    };
  },
});


export const getWorkspaceMembers = query({
  args: {
    workspaceId: v.id("workspaces"),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    const currentUser = await ctx.db
      .query("users")
      .withIndex("by_token_identifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!currentUser) {
      throw new Error("User profile not found.");
    }

    const currentMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("userId", currentUser._id)
      )
      .unique();

    if (!currentMembership) {
      throw new Error("You are not a workspace member.");
    }

    const memberships = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    const members = await Promise.all(
      memberships.map(async (membership) => {
        const user = await ctx.db.get(membership.userId);

        if (!user) return null;

        return {
          userId: user._id,
          name: user.name,
          email: user.email ?? "No email available",
          role: membership.role,
          joinedAt: membership.joinedAt,
        };
      })
    );

    return members.filter((member) => member !== null);
  },
});
