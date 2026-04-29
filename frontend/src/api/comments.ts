import type { Comment, CommentCreateRequest } from "../types/api";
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
