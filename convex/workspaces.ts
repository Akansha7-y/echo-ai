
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
