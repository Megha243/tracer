/**
 * Project API — real backend calls via /api/v1/projects and /api/v1/issues.
 */

import { api } from "./client";
import type {
  Project,
  ProjectCreateRequest,
  ProjectUpdateRequest,
  ProjectMember,
  ProjectInvitation,
  ProjectTag,
} from "../types/project";
import type { Issue } from "../types/api";
import type { IssueCreateRequest, IssueUpdateRequest } from "../types/api";

// ---------------------------------------------------------------------------
// Project CRUD
// ---------------------------------------------------------------------------

export async function listProjects(): Promise<Project[]> {
  const { data } = await api.get<Project[]>("/projects");
  return data;
}

export async function getProject(id: number): Promise<Project> {
  const { data } = await api.get<Project>(`/projects/${id}`);
  return data;
}

export async function createProject(data: ProjectCreateRequest): Promise<Project> {
  const { data: project } = await api.post<Project>("/projects", data);
  return project;
}

export async function updateProject(
  id: number,
  data: ProjectUpdateRequest,
): Promise<Project> {
  const { data: project } = await api.patch<Project>(`/projects/${id}`, data);
  return project;
}

export async function deleteProject(id: number): Promise<void> {
  await api.delete(`/projects/${id}`);
}

// ---------------------------------------------------------------------------
// Pin / Unpin
// ---------------------------------------------------------------------------

export async function pinProject(id: number): Promise<void> {
  await api.post(`/projects/${id}/pin`);
}

export async function unpinProject(id: number): Promise<void> {
  await api.delete(`/projects/${id}/pin`);
}

// ---------------------------------------------------------------------------
// Project Issues (uses the global /issues endpoint with project_id filter)
// ---------------------------------------------------------------------------

export async function listProjectIssues(projectId: number): Promise<Issue[]> {
  const { data } = await api.get<{ items: Issue[] }>("/issues", {
    params: { project_id: projectId, limit: 100 },
  });
  return data.items;
}

export async function createProjectIssue(
  projectId: number,
  data: IssueCreateRequest,
): Promise<Issue> {
  const { data: issue } = await api.post<Issue>("/issues", {
    ...data,
    project_id: projectId,
  });
  return issue;
}

export async function updateProjectIssue(
  _projectId: number,
  issueId: number,
  data: IssueUpdateRequest,
): Promise<Issue> {
  const { data: issue } = await api.patch<Issue>(`/issues/${issueId}`, data);
  return issue;
}

export async function deleteProjectIssue(
  _projectId: number,
  issueId: number,
): Promise<void> {
  await api.delete(`/issues/${issueId}`);
}

// ---------------------------------------------------------------------------
// Project Members
// ---------------------------------------------------------------------------

export async function removeProjectMember(
  projectId: number,
  memberId: string,
): Promise<void> {
  await api.delete(`/projects/${projectId}/members`, {
    data: { user_id: memberId },
  });
}

// ---------------------------------------------------------------------------
// Project Invitations
// ---------------------------------------------------------------------------

export async function inviteProjectMember(
  projectId: number,
  email: string,
): Promise<ProjectInvitation> {
  const { data } = await api.post<ProjectInvitation>(
    `/projects/${projectId}/invitations`,
    { email },
  );
  return data;
}

export async function listPendingInvitations(
  projectId: number,
  offset = 0,
  limit = 20,
): Promise<ProjectInvitation[]> {
  const { data } = await api.get<ProjectInvitation[]>(
    `/projects/${projectId}/invitations`,
    { params: { offset, limit } },
  );
  return data;
}

export async function revokeInvitation(
  projectId: number,
  invitationId: number,
): Promise<void> {
  await api.delete(`/projects/${projectId}/invitations/${invitationId}`);
}

export async function acceptInvitation(token: string): Promise<ProjectInvitation> {
  const { data } = await api.post<ProjectInvitation>(
    `/invitations/accept`,
    null,
    { params: { token } },
  );
  return data;
}

// Re-export types for convenience
export type { Project, ProjectMember, ProjectInvitation, ProjectTag };

// ---------------------------------------------------------------------------
// Project Tags
// ---------------------------------------------------------------------------

export async function listProjectTags(projectId: number): Promise<ProjectTag[]> {
  const { data } = await api.get<ProjectTag[]>(`/projects/${projectId}/tags`);
  return data;
}

export async function createProjectTag(projectId: number, name: string): Promise<ProjectTag> {
  const { data } = await api.post<ProjectTag>(`/projects/${projectId}/tags`, { name });
  return data;
}

export async function deleteProjectTag(projectId: number, tagId: number): Promise<void> {
  await api.delete(`/projects/${projectId}/tags/${tagId}`);
}
