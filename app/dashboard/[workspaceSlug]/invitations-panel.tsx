
"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

type WorkspaceRole = "owner" | "admin" | "member";
type InvitationRole = "admin" | "member";

interface InvitationsPanelProps {
  workspaceId: Id<"workspaces">;
  role: WorkspaceRole;
}

export default function InvitationsPanel({
  workspaceId,
  role,
}: InvitationsPanelProps) {
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InvitationRole>("member");
  const [inviteLink, setInviteLink] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [revokingId, setRevokingId] =
    useState<Id<"workspaceInvitations"> | null>(null);
  const [removingUserId, setRemovingUserId] =
    useState<Id<"users"> | null>(null);

  const invitations = useQuery(
    api.invitations.getWorkspaceInvitations,
    role === "owner" || role === "admin" ? { workspaceId } : "skip"
  );

  const members = useQuery(
  api.workspaces.getWorkspaceMembers,
  { workspaceId }
);

  const createInvitation = useMutation(api.invitations.createInvitation);
  const revokeInvitation = useMutation(api.invitations.revokeInvitation);
  const removeWorkspaceMember = useMutation(
    api.workspaces.removeWorkspaceMember
  );

//   if (role === "member") {
//     return null;
//   }

  async function handleCreateInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setInviteLink("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter an email address.");
      return;
    }

    if (inviteRole === "admin" && role !== "owner") {
      setError("Only workspace owners can invite administrators.");
      return;
    }

    try {
      setLoading(true);

      const result = await createInvitation({
        workspaceId,
        email: normalizedEmail,
        role: inviteRole,
      });

      const link = `${window.location.origin}/invite/${result.token}`;

      setInviteLink(link);
      setEmail("");
      setSuccess("Invitation created successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create invitation."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyLink() {
    if (!inviteLink) return;

    try {
      await navigator.clipboard.writeText(inviteLink);
      setSuccess("Invitation link copied successfully.");
    } catch {
      setError("Unable to copy the invitation link. Please copy it manually.");
    }
  }

  async function handleRevokeInvitation(
    invitationId: Id<"workspaceInvitations">
  ) {
    const confirmed = window.confirm(
      "Are you sure you want to revoke this invitation?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      setRevokingId(invitationId);

      await revokeInvitation({
        invitationId,
      });

      setSuccess("Invitation revoked successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to revoke invitation."
      );
    } finally {
      setRevokingId(null);
    }
  }

  async function handleRemoveMember(
    userId: Id<"users">,
    memberName: string,
    memberRole: WorkspaceRole
  ) {
    if (memberRole === "owner") {
      setError("You cannot remove a workspace owner.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to remove ${memberName} (${memberRole}) from this workspace?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      setRemovingUserId(userId);

      await removeWorkspaceMember({
        workspaceId,
        userId,
      });

      setSuccess(`${memberName} was removed from the workspace.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove workspace member."
      );
    } finally {
      setRemovingUserId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Invitation form - Owners and Admins only */}
    {role !== "member" && (
      <section className="rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900">
          Invite team members
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Invite people to collaborate in this workspace.
        </p>

        <form onSubmit={handleCreateInvitation} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="invite-email"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Email address
            </label>

            <input
              id="invite-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              required
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="invite-role"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Workspace role
            </label>

            <select
              id="invite-role"
              value={inviteRole}
              onChange={(event) =>
                setInviteRole(event.target.value as InvitationRole)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="member">Member</option>

              {role === "owner" && (
                <option value="admin">Admin</option>
              )}
            </select>

            {role === "admin" && (
              <p className="mt-1 text-xs text-gray-500">
                Administrators can invite members but cannot invite other
                administrators.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Creating invitation..." : "Send invitation"}
          </button>
        </form>

        {inviteLink && (
          <div className="mt-5 rounded-lg border border-gray-200 bg-gray-50 p-4">
            <p className="mb-2 text-sm font-medium text-gray-700">
              Invitation link
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={inviteLink}
                className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
              />

              <button
                type="button"
                onClick={handleCopyLink}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
              >
                Copy link
              </button>
            </div>
          </div>
        )}
      </section>
    )}

      {/* Feedback */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      {/* Workspace members */}
      <section className="rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900">
          Workspace members
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          People who currently have access to this workspace.
        </p>

        {members === undefined ? (
          <p className="mt-4 text-sm text-gray-500">Loading members...</p>
        ) : members.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">
            No workspace members found.
          </p>
        ) : (
          <div className="mt-5 divide-y divide-gray-200">
            {members.map((member) => (
              <div
                key={member.userId}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-gray-900">
                    {member.name}
                  </p>

                  <p className="text-sm text-gray-500">
                    {member.email || "No email available"}
                  </p>

                  <span className="mt-1 inline-block rounded-full bg-gray-100 px-2 py-1 text-xs font-medium capitalize text-gray-700">
                    {member.role}
                  </span>
                </div>

                {role === "owner" && member.role !== "owner" && (
                  <button
                    type="button"
                    disabled={removingUserId === member.userId}
                    onClick={() =>
                      handleRemoveMember(
                        member.userId,
                        member.name,
                        member.role
                      )
                    }
                    className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {removingUserId === member.userId
                      ? "Removing..."
                      : "Remove member"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Invitations list */}
      <section className="rounded-xl border border-gray-200 p-6">
        <h2 className="text-xl font-semibold text-gray-900">
          Workspace invitations
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          View and manage invitations sent to your team.
        </p>

        {invitations === undefined ? (
          <p className="mt-4 text-sm text-gray-500">
            Loading invitations...
          </p>
        ) : invitations.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">
            No invitations found.
          </p>
        ) : (
          <div className="mt-5 divide-y divide-gray-200">
            {invitations.map((invitation) => (
              <div
                key={invitation._id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-gray-900">
                    {invitation.email}
                  </p>

                  <p className="text-sm capitalize text-gray-500">
                    Role: {invitation.role}
                  </p>

                  <p className="mt-1 text-xs capitalize text-gray-500">
                    Status: {invitation.status}
                  </p>
                </div>

                {invitation.status === "pending" && (
                  <button
                    type="button"
                    disabled={revokingId === invitation._id}
                    onClick={() =>
                      handleRevokeInvitation(invitation._id)
                    }
                    className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {revokingId === invitation._id
                      ? "Revoking..."
                      : "Revoke invitation"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
