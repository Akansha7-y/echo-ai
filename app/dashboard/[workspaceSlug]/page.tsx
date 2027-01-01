
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Suspense } from "react";
import InvitationsPanel from "./invitations-panel";


type SyncStatus = "idle" | "syncing" | "ready" | "error";

// export default function WorkspaceDashboardPage() {
  function WorkspaceDashboardContent() {
  const params = useParams<{ workspaceSlug: string }>();
  const workspaceSlug = params.workspaceSlug;

  const { isAuthenticated, isLoading } = useConvexAuth();

  const syncCurrentUser = useMutation(api.users.syncCurrentUser);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [syncError, setSyncError] = useState("");

  // Synchronize user even when accessing a workspace URL directly.
  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      setSyncStatus("idle");
      return;
    }

    let cancelled = false;

    async function syncUser() {
      setSyncStatus("syncing");
      setSyncError("");

      try {
        await syncCurrentUser();

        if (!cancelled) {
          setSyncStatus("ready");
        }
      } catch (error) {
        if (!cancelled) {
          setSyncError(
            error instanceof Error
              ? error.message
              : "Account synchronization failed."
          );
          setSyncStatus("error");
        }
      }
    }

    void syncUser();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isLoading, syncCurrentUser]);

  // Fetch the requested workspace.
  const workspace = useQuery(
    api.workspaces.getWorkspaceBySlug,
    syncStatus === "ready" ? { slug: workspaceSlug } : "skip"
  );

  // Fetch all accessible workspaces for switching.
  const workspaces = useQuery(
    api.workspaces.getMyWorkspaces,
    syncStatus === "ready" ? {} : "skip"
  );

  if (isLoading || syncStatus === "idle" || syncStatus === "syncing") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">Loading your workspace...</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Please sign in to continue.
      </main>
    );
  }

  if (syncStatus === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-white">
        <div className="text-center">
          <h1 className="text-xl font-semibold">
            Account synchronization failed
          </h1>
          <p className="mt-3 text-sm text-red-400">{syncError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-white px-5 py-2 font-semibold text-slate-950"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (workspace === undefined || workspaces === undefined) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">Loading workspace data...</p>
      </main>
    );
  }

  if (!workspace) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-white">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold">
            Workspace not found
          </h1>

          <p className="mt-3 text-slate-400">
            This workspace does not exist or you do not have permission to access it.
          </p>

          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-lg bg-white px-5 py-3 font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white">

      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <Link
              href="/dashboard"
              className="text-sm text-slate-400 transition hover:text-white"
            >
              Echo AI / Workspaces
            </Link>

            <h1 className="mt-2 text-2xl font-bold">
              {workspace.name}
            </h1>
          </div>

          <span className="rounded-full bg-blue-500/10 px-4 py-2 text-sm capitalize text-blue-400">
            {workspace.role}
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">

        {/* Welcome */}
        <section>
          <p className="text-sm font-medium text-blue-400">
            WORKSPACE OVERVIEW
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            Welcome to {workspace.name}
          </h2>

          <p className="mt-3 text-slate-400">
            Manage your AI-powered customer support operations.
          </p>
        </section>

        {/* Workspace Information */}
        <section className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">
              Workspace name
            </p>

            <h3 className="mt-3 text-lg font-semibold">
              {workspace.name}
            </h3>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">
              Workspace URL
            </p>

            <h3 className="mt-3 break-all text-lg font-semibold">
              /{workspace.slug}
            </h3>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">
              Your role
            </p>

            <h3 className="mt-3 text-lg font-semibold capitalize">
              {workspace.role}
            </h3>
          </div>

        </section>

        {/* Coming Soon */}
        <section className="mt-10 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h3 className="text-lg font-semibold">
            AI Customer Support
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Your AI agents, conversations, knowledge base and analytics
            will be managed here.
          </p>

          <span className="mt-4 inline-block rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-400">
            Coming soon
          </span>
        </section>


{/* Workspace Invitations */}
<InvitationsPanel
  workspaceId={workspace._id}
  role={workspace.role}
/>

        {/* Workspace Switching */}
        <section className="mt-12">
          <h2 className="text-xl font-semibold">
            Switch workspace
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Switch between organizations you belong to.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">

            {workspaces.map((item) => (
              <Link
                key={item._id}
                href={`/dashboard/${item.slug}`}
                className={`rounded-xl border p-5 transition ${
                  item._id === workspace._id
                    ? "border-blue-500 bg-blue-500/10"
                    : "border-slate-800 bg-slate-900 hover:border-slate-600"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">
                      {item.name}
                    </h3>

                    <p className="mt-1 text-sm text-slate-400">
                      /{item.slug}
                    </p>
                  </div>

                  <span className="text-xs capitalize text-slate-400">
                    {item.role}
                  </span>
                </div>

                {item._id === workspace._id && (
                  <p className="mt-3 text-xs font-medium text-blue-400">
                    Current workspace
                  </p>
                )}
              </Link>
            ))}

          </div>
        </section>

        {/* Back */}
        <div className="mt-12">
          <Link
            href="/dashboard"
            className="text-sm text-slate-400 transition hover:text-white"
          >
            ← Back to all workspaces
          </Link>
        </div>

      </div>
    </main>
  );
}

export default function WorkspaceDashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          <p className="text-slate-400">
            Loading workspace...
          </p>
        </main>
      }
    >
      <WorkspaceDashboardContent />
    </Suspense>
  );
}