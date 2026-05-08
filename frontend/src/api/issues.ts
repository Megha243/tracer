import type {
  Issue,
  IssueCreateRequest,
  IssueFilters,
  IssueUpdateRequest,
  PaginatedIssueList,
} from "../types/api";
import { api } from "./client";

export async function listIssues(filters?: IssueFilters): Promise<PaginatedIssueList> {
  const { data } = await api.get<PaginatedIssueList>("/issues", { params: filters });
  return data;
}

export async function getIssue(id: number): Promise<Issue> {
  const { data } = await api.get<Issue>(`/issues/${id}`);
  return data;
}

export async function createIssue(payload: IssueCreateRequest): Promise<Issue> {
  const { data } = await api.post<Issue>("/issues", payload);
  return data;
}

export async function updateIssue(
  id: number,
  payload: IssueUpdateRequest,
): Promise<Issue> {
  const { data } = await api.patch<Issue>(`/issues/${id}`, payload);
  return data;
}

export async function deleteIssue(id: number): Promise<void> {
  await api.delete(`/issues/${id}`);
}
