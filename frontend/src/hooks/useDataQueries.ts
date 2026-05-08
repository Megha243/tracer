import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as issuesApi from "../api/issues";
import * as commentsApi from "../api/comments";
import * as usersApi from "../api/users";
import type { Issue, IssueCreateRequest, IssueUpdateRequest, Comment, CommentCreateRequest, CommentUpdateRequest, User, PaginatedIssueList } from "../types/api";
import { queryKeys } from "./queryClient";

// ─── Issues ──────────────────────────────────────────────────────────────────

export function useIssues(filters?: Record<string, string | number | undefined>) {
  const cleaned = filters ? Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== "")) : {};
  return useQuery<PaginatedIssueList>({
    queryKey: queryKeys.issues.all(cleaned),
    queryFn: () => issuesApi.listIssues(cleaned as Parameters<typeof issuesApi.listIssues>[0]),
  });
}

export function useIssue(id: number | null) {
  return useQuery<Issue>({
    queryKey: queryKeys.issues.detail(id!),
    queryFn: () => issuesApi.getIssue(id!),
    enabled: id != null && Number.isFinite(id),
  });
}

export function useCreateIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: IssueCreateRequest) => issuesApi.createIssue(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["issues"] }); },
  });
}

export function useUpdateIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: IssueUpdateRequest }) => issuesApi.updateIssue(id, data),
    onSuccess: (_result, { id }) => {
      qc.invalidateQueries({ queryKey: queryKeys.issues.detail(id) });
      qc.invalidateQueries({ queryKey: ["issues"] });
    },
  });
}

export function useDeleteIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => issuesApi.deleteIssue(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["issues"] }); },
  });
}

// ─── Comments ────────────────────────────────────────────────────────────────

export function useComments(issueId: number | null) {
  return useQuery<Comment[]>({
    queryKey: queryKeys.issues.comments(issueId!),
    queryFn: () => commentsApi.listComments(issueId!),
    enabled: issueId != null && Number.isFinite(issueId),
  });
}

export function useCreateComment(issueId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CommentCreateRequest) => commentsApi.createComment(issueId, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.issues.comments(issueId) }); },
  });
}

export function useUpdateComment(issueId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId, data }: { commentId: number; data: CommentUpdateRequest }) =>
      commentsApi.updateComment(issueId, commentId, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.issues.comments(issueId) }); },
  });
}

export function useDeleteComment(issueId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (commentId: number) => commentsApi.deleteComment(issueId, commentId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.issues.comments(issueId) }); },
  });
}

// ─── Users ───────────────────────────────────────────────────────────────────

export function useUsers() {
  return useQuery<User[]>({
    queryKey: queryKeys.users.all,
    queryFn: usersApi.listUsers,
    staleTime: 60_000, // users list changes rarely
  });
}
