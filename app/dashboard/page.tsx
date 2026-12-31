
"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

type SyncStatus = "idle" | "syncing" | "ready" | "error";

function generateSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function DashboardPage() {
  const { isAuthenticated, isLoading } = useConvexAuth();

  const syncCurrentUser = useMutation(api.users.syncCurrentUser);
  const createWorkspace = useMutation(api.workspaces.createWorkspace);

  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [syncError, setSyncError] = useState("");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");

  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Synchronize the Clerk user with Convex.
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
      } catch (err) {
        if (!cancelled) {
          setSyncError(
            err instanceof Error
              ? err.message
              : "Unable to synchronize your account."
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

  // Query workspaces only after user synchronization.
  const workspaces = useQuery(
    api.workspaces.getMyWorkspaces,
    syncStatus === "ready" ? {} : "skip"
  );

  function handleNameChange(value: string) {
    setName(value);
    setSlug(generateSlug(value));
    setError("");
    setSuccess("");
  }

  async function handleCreateWorkspace(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!name.trim() || !slug.trim()) {
      setError("Please enter a valid workspace name and URL.");
      return;
    }

    setIsCreating(true);

    try {
      await createWorkspace({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
      });

      setName("");
      setSlug("");
      setSuccess("Workspace created successfully!");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsCreating(false);
    }
  }

  if (isLoading || syncStatus === "idle" || syncStatus === "syncing") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <p className="text-slate-400">
          Preparing your Echo AI workspace...
        </p>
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
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold">
            Account synchronization failed
          </h1>

          <p className="mt-3 text-sm text-red-400">
            {syncError}
          </p>

          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-white px-5 py-2 text-sm font-semibold text-slate-950"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (workspaces === undefined) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Loading your workspaces...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-white">
      <div className="mx-auto max-w-3xl">

        {/* Dashboard Header */}
        <header className="mb-12">
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome to Echo AI
          </h1>

          <p className="mt-3 text-slate-400">
            Manage your AI-powered customer support operations
            through your workspaces.
          </p>
        </header>

        {/* Existing Workspaces */}
        {workspaces.length > 0 && (
          <section className="mb-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                Your workspaces
              </h2>

              <span className="text-sm text-slate-400">
                {workspaces.length} workspace
                {workspaces.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="space-y-3">
              {workspaces.map((workspace) => (
                <Link
                  key={workspace._id}
                  href={`/dashboard/${workspace.slug}`}
                  className="block rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-blue-500 hover:bg-slate-800/80"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold">
                        {workspace.name}
                      </h3>

                      <p className="mt-1 text-sm text-slate-400">
                        /{workspace.slug}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-slate-800 px-3 py-1 text-xs capitalize text-slate-300">
                        {workspace.role}
                      </span>

                      <span className="text-slate-400">
                        →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Create Workspace */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <h2 className="text-xl font-semibold">
            Create a new workspace
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Set up a workspace for your organization or business.
          </p>

          <form
            onSubmit={handleCreateWorkspace}
            className="mt-7 space-y-5"
          >
            {/* Workspace Name */}
            <div>
              <label
                htmlFor="workspace-name"
                className="mb-2 block text-sm font-medium"
              >
                Workspace name
              </label>

              <input
                id="workspace-name"
                type="text"
                value={name}
                onChange={(event) =>
                  handleNameChange(event.target.value)
                }
                placeholder="Acme Corporation"
                maxLength={80}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
              />
            </div>

            {/* Workspace URL */}
            <div>
              <label
                htmlFor="workspace-slug"
                className="mb-2 block text-sm font-medium"
              >
                Workspace URL
              </label>

              <div className="flex items-center rounded-lg border border-slate-700 bg-slate-950 px-4 focus-within:border-blue-500">
                <span className="text-sm text-slate-500">
                  echo.ai/
                </span>

                <input
                  id="workspace-slug"
                  type="text"
                  value={slug}
                  onChange={(event) => {
                    setSlug(generateSlug(event.target.value));
                    setError("");
                    setSuccess("");
                  }}
                  placeholder="acme-corporation"
                  maxLength={60}
                  required
                  className="min-w-0 flex-1 bg-transparent py-3 text-white outline-none placeholder:text-slate-600"
                />
              </div>

              <p className="mt-2 text-xs text-slate-500">
                Lowercase letters, numbers and hyphens only.
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </p>
            )}

            {/* Success Message */}
            {success && (
              <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-400">
                {success}
              </p>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isCreating}
              className="w-full rounded-lg bg-white px-5 py-3 font-semibold text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCreating
                ? "Creating workspace..."
                : "Create workspace"}
            </button>
          </form>
        </section>

      </div>
    </main>
  );
}
