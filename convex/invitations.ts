
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { v } from "convex/values";

const INVITATION_DURATION = 7 * 24 * 60 * 60 * 1000;

// Generate a 256-bit token inside the Convex mutation.
function generateToken(): string {
  const bytes = new Uint8Array(32);

  crypto.getRandomValues(bytes);

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Hash tokens before database storage.
async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Get authenticated user.
async function getCurrentUser(ctx: QueryCtx | MutationCtx) {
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
    throw new Error("User profile not found. Sync your account first.");
  }

  return user;
}

// Get membership role.
async function getWorkspaceRole(
  ctx: QueryCtx | MutationCtx,
  workspaceId: Id<"workspaces">,
  userId: Id<"users">
) {
  const membership = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspace_and_user", (q) =>
      q.eq("workspaceId", workspaceId)
        .eq("userId", userId)
    )
    .unique();

  return membership?.role ?? null;
}

// Create invitation.
export const createInvitation = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    email: v.string(),
    role: v.union(
      v.literal("admin"),
      v.literal("member")
    ),
  },

  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);

    const workspace = await ctx.db.get(args.workspaceId);

    if (!workspace) {
      throw new Error("Workspace not found.");
    }

    const currentRole = await getWorkspaceRole(
      ctx,
      args.workspaceId,
      user._id
    );

    if (currentRole !== "owner" && currentRole !== "admin") {
      throw new Error("You cannot invite members.");
    }

    if (args.role === "admin" && currentRole !== "owner") {
      throw new Error("Only owners can invite admins.");
    }

    const email = args.email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Invalid email address.");
    }

    if (user.email?.toLowerCase() === email) {
      throw new Error("You cannot invite yourself.");
    }

    const now = Date.now();

    const existingInvitations = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_workspace_and_email", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("email", email)
      )
      .collect();

    for (const invitation of existingInvitations) {
      if (
        invitation.status === "pending" &&
        invitation.expiresAt > now
      ) {
        throw new Error(
          "A pending invitation already exists."
        );
      }

      if (
        invitation.status === "pending" &&
        invitation.expiresAt <= now
      ) {
        await ctx.db.patch(invitation._id, {
          status: "expired",
        });
      }
    }

    const token = generateToken();
    const tokenHash = await hashToken(token);

    const invitationId = await ctx.db.insert(
      "workspaceInvitations",
      {
        workspaceId: args.workspaceId,
        email,
        role: args.role,
        invitedBy: user._id,
        tokenHash,
        status: "pending",
        createdAt: now,
        expiresAt: now + INVITATION_DURATION,
      }
    );

    // Raw token is returned only to the authorized inviter.
    return {
      invitationId,
      token,
    };
  },
});

// List invitations.
export const getWorkspaceInvitations = query({
  args: {
    workspaceId: v.id("workspaces"),
  },

  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);

    const role = await getWorkspaceRole(
      ctx,
      args.workspaceId,
      user._id
    );

    if (role !== "owner" && role !== "admin") {
      throw new Error("You cannot view invitations.");
    }

    const invitations = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_workspace", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    return invitations.map((invitation) => ({
      _id: invitation._id,
      email: invitation.email,
      role: invitation.role,
      status:
        invitation.status === "pending" &&
        invitation.expiresAt <= Date.now()
          ? "expired"
          : invitation.status,
      createdAt: invitation.createdAt,
      expiresAt: invitation.expiresAt,
      acceptedAt: invitation.acceptedAt,
    }));
  },
});

// Preview invitation before acceptance.
export const getInvitationPreview = query({
  args: {
    token: v.string(),
  },

  handler: async (ctx, args) => {
    if (!/^[a-f0-9]{64}$/i.test(args.token)) {
      return null;
    }

    const tokenHash = await hashToken(args.token);

    const invitation = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_token_hash", (q) =>
        q.eq("tokenHash", tokenHash)
      )
      .unique();

    if (!invitation) {
      return null;
    }

    const workspace = await ctx.db.get(
      invitation.workspaceId
    );

    if (!workspace) {
      return null;
    }

    return {
      email: invitation.email,
      role: invitation.role,
      workspaceName: workspace.name,
      status:
        invitation.status === "pending" &&
        invitation.expiresAt <= Date.now()
          ? "expired"
          : invitation.status,
      expiresAt: invitation.expiresAt,
    };
  },
});

// Accept invitation.
export const acceptInvitation = mutation({
  args: {
    token: v.string(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Please sign in first.");
    }

    // Require a verified Clerk email claim.
    if (identity.emailVerified !== true || !identity.email) {
      throw new Error(
        "Please verify your email address before accepting."
      );
    }

    if (!/^[a-f0-9]{64}$/i.test(args.token)) {
      throw new Error("Invalid invitation token.");
    }

    const email = identity.email.trim().toLowerCase();
    const tokenHash = await hashToken(args.token);

    const invitation = await ctx.db
      .query("workspaceInvitations")
      .withIndex("by_token_hash", (q) =>
        q.eq("tokenHash", tokenHash)
      )
      .unique();

    if (!invitation) {
      throw new Error("Invitation not found.");
    }

    if (invitation.status !== "pending") {
      throw new Error("This invitation is no longer active.");
    }

    if (invitation.expiresAt <= Date.now()) {
      await ctx.db.patch(invitation._id, {
        status: "expired",
      });

      return { status: "expired" as const };
    }

    if (email !== invitation.email) {
      throw new Error(
        "This invitation belongs to a different email address."
      );
    }

    const workspace = await ctx.db.get(
      invitation.workspaceId
    );

    if (!workspace) {
      throw new Error("Workspace no longer exists.");
    }

    // Synchronize or create the accepting user profile.
    let user = await ctx.db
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
      email,
      ...(identity.pictureUrl
        ? { imageUrl: identity.pictureUrl }
        : {}),
      updatedAt: now,
    };

    if (user) {
      await ctx.db.patch(user._id, profile);
      user = { ...user, ...profile };
    } else {
      const userId = await ctx.db.insert("users", {
        ...profile,
        createdAt: now,
      });

      user = await ctx.db.get(userId);

      if (!user) {
        throw new Error("Unable to create user profile.");
      }
    }

    const existingMembership = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_and_user", (q) =>
        q.eq("workspaceId", invitation.workspaceId)
          .eq("userId", user._id)
      )
      .unique();

   if (existingMembership) {
  throw new Error("You are already a member of this workspace.");
}

await ctx.db.insert("workspaceMembers", {
  workspaceId: invitation.workspaceId,
  userId: user._id,
  role: invitation.role,
  joinedAt: now,
});

    await ctx.db.patch(invitation._id, {
      status: "accepted",
      acceptedAt: now,
    });

    return {
      status: "accepted" as const,
      workspaceSlug: workspace.slug,
    };
  },
});

// Revoke invitation.
export const revokeInvitation = mutation({
  args: {
    invitationId: v.id("workspaceInvitations"),
  },

  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);

    const invitation = await ctx.db.get(args.invitationId);

    if (!invitation) {
      throw new Error("Invitation not found.");
    }

    const role = await getWorkspaceRole(
      ctx,
      invitation.workspaceId,
      user._id
    );

    if (role !== "owner" && role !== "admin") {
      throw new Error("You cannot revoke this invitation.");
    }

    if (invitation.status !== "pending") {
      throw new Error("Only pending invitations can be revoked.");
    }

    await ctx.db.patch(invitation._id, {
      status: "revoked",
    });

    return invitation._id;
  },
});
