import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // 30s — data is "fresh" and won't refetch
      gcTime: 5 * 60_000, // 5min — unused cache kept this long
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// ─── Query key factories ─────────────────────────────────────────────────────
// Centralised so invalidation is consistent across the app.

export const queryKeys = {
  projects: {
    all: ["projects"] as const,
    detail: (id: number) => ["projects", id] as const,
    issues: (projectId: number) => ["projects", projectId, "issues"] as const,
  },
  issues: {
    all: (filters?: Record<string, unknown>) => ["issues", filters ?? {}] as const,
    detail: (id: number) => ["issues", id] as const,
    comments: (issueId: number) => ["issues", issueId, "comments"] as const,
  },
  users: {
    all: ["users"] as const,
  },
} as const;
