import type { Comment, CommentCreateRequest, CommentUpdateRequest } from "../types/api";
import { api } from "./client";

export async function listComments(issueId: number): Promise<Comment[]> {
  const { data } = await api.get<Comment[]>(`/issues/${issueId}/comments`);
  return data;
}

export async function createComment(
  issueId: number,
  payload: CommentCreateRequest,
): Promise<Comment> {
  const { data } = await api.post<Comment>(
    `/issues/${issueId}/comments`,
    payload,
  );
  return data;
}

export async function updateComment(
  issueId: number,
  commentId: number,
  payload: CommentUpdateRequest,
): Promise<Comment> {
  const { data } = await api.patch<Comment>(
    `/issues/${issueId}/comments/${commentId}`,
    payload,
  );
  return data;
}

export async function deleteComment(
  issueId: number,
  commentId: number,
): Promise<void> {
  await api.delete(`/issues/${issueId}/comments/${commentId}`);
}
