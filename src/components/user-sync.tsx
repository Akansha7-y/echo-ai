
"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useConvexAuth } from "convex/react";
import { api } from "../../convex/_generated/api";

export default function UserSync() {
  const { isAuthenticated, isLoading } = useConvexAuth();

  const syncCurrentUser = useMutation(api.users.syncCurrentUser);

  const user = useQuery(
    api.users.getCurrentUser,
    isAuthenticated ? {} : "skip"
  );

  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    let cancelled = false;

    async function syncUser() {
      try {
        await syncCurrentUser();
      } catch (error) {
        if (!cancelled) {
          setSyncError(
            error instanceof Error ? error.message : "User sync failed"
          );
        }
      }
    }

    void syncUser();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, syncCurrentUser]);

  if (isLoading) {
    return <p>Checking authentication...</p>;
  }

  if (!isAuthenticated) {
    return <p>Please sign in.</p>;
  }

  if (syncError) {
    return <p className="text-red-600">{syncError}</p>;
  }

  if (user === undefined || user === null) {
    return <p>Creating your Echo AI profile...</p>;
  }

  return (
    <div className="w-full max-w-lg rounded-xl border p-5 space-y-3">
      <h2 className="text-xl font-semibold text-green-600">
        User profile synchronized!
      </h2>

      <div>
        <p className="text-sm text-gray-500">Name</p>
        <p>{user.name}</p>
      </div>

      <div>
        <p className="text-sm text-gray-500">Email</p>
        <p>{user.email ?? "Not provided"}</p>
      </div>

      <div>
        <p className="text-sm text-gray-500">Clerk User ID</p>
        <p className="break-all text-sm">{user.clerkId}</p>
      </div>

      <div>
        <p className="text-sm text-gray-500">Convex Database ID</p>
        <p className="break-all text-sm">{user._id}</p>
      </div>
    </div>
  );
}
