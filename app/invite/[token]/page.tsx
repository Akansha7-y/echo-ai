
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { Suspense, useState } from "react";
import { api } from "../../../convex/_generated/api";

// export default function InvitationAcceptancePage() {
    function InvitationAcceptanceContent() {
  const params = useParams<{ token: string }>();
  const router = useRouter();

  const token = params.token;

  const { isLoaded, isSignedIn, user } = useUser();
  const { isAuthenticated, isLoading } = useConvexAuth();

  const preview = useQuery(
    api.invitations.getInvitationPreview,
    token ? { token } : "skip"
  );

  const acceptInvitation = useMutation(
    api.invitations.acceptInvitation
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const invitationPath = `/invite/${encodeURIComponent(token)}`;
  const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(
    invitationPath
  )}`;

  async function handleAccept() {
    setError("");
    setLoading(true);

    try {
      const result = await acceptInvitation({ token });

      if (result.status === "expired") {
        setError("This invitation has expired.");
        return;
      }

      if (result.status === "accepted" && result.workspaceSlug) {
        router.push(`/dashboard/${result.workspaceSlug}`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to accept invitation."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!isLoaded || isLoading || preview === undefined) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">
          Loading invitation...
        </p>
      </main>
    );
  }

  if (!preview) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-white">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">
            Invalid invitation
          </h1>
          <p className="mt-3 text-slate-400">
            This invitation link is invalid or no longer exists.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-lg bg-white px-5 py-3 font-semibold text-slate-950"
          >
            Go to dashboard
          </Link>
        </div>
      </main>
    );
  }

  if (preview.status !== "pending") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-white">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">
            Invitation unavailable
          </h1>
          <p className="mt-3 text-slate-400">
            This invitation is {preview.status}.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-lg bg-white px-5 py-3 font-semibold text-slate-950"
          >
            Go to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-white">
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
        <div className="text-center">
          <h1 className="text-3xl font-bold">
            {/* You're invited! */}
            You&apos;re invited!
          </h1>

          <p className="mt-3 text-slate-400">
            {/* You've been invited to join a workspace on Echo AI. */}
            You&apos;ve been invited to join a workspace on Echo AI.
          </p>
        </div>

        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-950 p-5">
          <p className="text-sm text-slate-400">
            Workspace
          </p>

          <h2 className="mt-2 text-xl font-semibold">
            {preview.workspaceName}
          </h2>

          <div className="mt-5">
            <p className="text-sm text-slate-400">
              Invited email
            </p>
            <p className="mt-1 break-all font-medium">
              {preview.email}
            </p>
          </div>

          <div className="mt-5">
            <p className="text-sm text-slate-400">
              Your workspace role
            </p>
            <span className="mt-2 inline-block rounded-full bg-blue-500/10 px-4 py-2 text-sm capitalize text-blue-400">
              {preview.role}
            </span>
          </div>
        </div>

        {error && (
          <p className="mt-5 rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {!isSignedIn ? (
          <div className="mt-8">
            <p className="mb-4 text-center text-sm text-slate-400">
              Sign in using the email address that received this invitation.
            </p>

            <Link
              href={signInUrl}
              className="block w-full rounded-lg bg-white px-5 py-3 text-center font-semibold text-slate-950 transition hover:bg-slate-200"
            >
              Sign in to accept invitation
            </Link>

            <Link
              href={`/sign-up?redirect_url=${encodeURIComponent(invitationPath)}`}
              className="mt-4 block text-center text-sm text-blue-400 hover:text-blue-300"
            >
              {/* Don't have an account? Sign up */}
              Don&apos;t have an account? Sign up
            </Link>
          </div>
        ) : (
          <div className="mt-8">
            <p className="mb-4 text-center text-sm text-slate-400">
              Signed in as{" "}
              <span className="text-white">
                {user?.primaryEmailAddress?.emailAddress ?? "Unknown email"}
              </span>
            </p>

            <button
              type="button"
              onClick={handleAccept}
              disabled={loading || !isAuthenticated}
              className="w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Accepting invitation..." : "Accept invitation"}
            </button>

            <p className="mt-4 text-center text-xs text-slate-500">
              You must use the invited email address to join this workspace.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
export default function InvitationAcceptancePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          <p className="text-slate-400">
            Loading invitation...
          </p>
        </main>
      }
    >
      <InvitationAcceptanceContent />
    </Suspense>
  );
}