/**
 * Project API — placeholder functions.
 * These return mock data for now. Replace with real API calls
 * once the backend endpoints are built.
 */

import type {
  Project,
  ProjectCreateRequest,
  ProjectUpdateRequest,
  ProjectMember,
  ProjectIssue,
} from "../types/project";

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

const MOCK_MEMBERS: ProjectMember[] = [
  { id: "u1", email: "user@email.com", username: "User", role: "owner" },
  { id: "u2", email: "alice@email.com", username: "Alice", role: "member" },
  { id: "u3", email: "rahul@email.com", username: "Rahul", role: "member" },
  { id: "u4", email: "steve@email.com", username: "Steve", role: "member" },
];

let nextIssueId = 8;

const MOCK_ISSUES: ProjectIssue[] = [
  { id: 1, title: "Design login page", description: "Create UI for login page", status: "open", priority: "high", assignee_id: "u1", assignee_name: "User", project_id: "p1", created_at: "2024-05-10T10:00:00Z", updated_at: "2024-05-10T10:00:00Z" },
  { id: 2, title: "Add authentication", description: null, status: "open", priority: "high", assignee_id: "u2", assignee_name: "Alice", project_id: "p1", created_at: "2024-05-10T11:00:00Z", updated_at: "2024-05-10T11:00:00Z" },
  { id: 3, title: "Setup database", description: null, status: "in_progress", priority: "medium", assignee_id: "u4", assignee_name: "Steve", project_id: "p1", created_at: "2024-05-08T09:00:00Z", updated_at: "2024-05-09T12:00:00Z" },
  { id: 4, title: "Project setup", description: null, status: "closed", priority: "low", assignee_id: "u2", assignee_name: "Alice", project_id: "p1", created_at: "2024-05-07T08:00:00Z", updated_at: "2024-05-08T14:00:00Z" },
  { id: 5, title: "Requirements doc", description: null, status: "closed", priority: "medium", assignee_id: "u3", assignee_name: "Rahul", project_id: "p1", created_at: "2024-05-05T08:00:00Z", updated_at: "2024-05-06T10:00:00Z" },
  { id: 6, title: "API integration", description: "Connect frontend to backend API", status: "open", priority: "critical", assignee_id: "u4", assignee_name: "Steve", project_id: "p2", created_at: "2024-05-09T10:00:00Z", updated_at: "2024-05-09T10:00:00Z" },
  { id: 7, title: "Write unit tests", description: null, status: "in_progress", priority: "medium", assignee_id: "u1", assignee_name: "User", project_id: "p2", created_at: "2024-05-08T10:00:00Z", updated_at: "2024-05-09T15:00:00Z" },
];

let MOCK_PROJECTS: Project[] = [
  {
    id: "p1", name: "P1", key: "P1", description: "This project aims to build a web application for managing tasks and projects efficiently.",
    status: "in_progress", created_by: "u1", creator_name: "User",
    created_at: "2024-05-10T10:00:00Z", updated_at: "2024-05-10T10:00:00Z",
    members: MOCK_MEMBERS,
  },
  {
    id: "p2", name: "P2", key: "P2", description: "Second project for testing.",
    status: "active", created_by: "u1", creator_name: "User",
    created_at: "2024-05-08T10:00:00Z", updated_at: "2024-05-08T10:00:00Z",
    members: [MOCK_MEMBERS[0], MOCK_MEMBERS[3]],
  },
  {
    id: "p3", name: "P3", key: "P3", description: null,
    status: "active", created_by: "u1", creator_name: "User",
    created_at: "2024-05-05T10:00:00Z", updated_at: "2024-05-05T10:00:00Z",
    members: [MOCK_MEMBERS[0]],
  },
];

// ---------------------------------------------------------------------------
// Simulated async delay
// ---------------------------------------------------------------------------
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Current user helper (mock — replace with real auth when backend is ready)
// ---------------------------------------------------------------------------
const CURRENT_USER_ID = "u1";

export function getCurrentUserId(): string {
  return CURRENT_USER_ID;
}

// ---------------------------------------------------------------------------
// Project CRUD
// ---------------------------------------------------------------------------

export async function listProjects(): Promise<Project[]> {
  await delay();
  // Only return projects the current user is a member of
  const uid = getCurrentUserId();
  return MOCK_PROJECTS
    .filter((p) => p.members.some((m) => m.id === uid))
    .map((p) => ({ ...p }));
}

export async function getProject(id: string): Promise<Project> {
  await delay();
  const p = MOCK_PROJECTS.find((p) => p.id === id);
  if (!p) throw new Error("Project not found");
  return { ...p };
}

export async function createProject(data: ProjectCreateRequest): Promise<Project> {
  await delay();
  const id = `p${MOCK_PROJECTS.length + 1}`;
  const project: Project = {
    id,
    name: data.name,
    key: data.name.replace(/\s+/g, "").substring(0, 4).toUpperCase(),
    description: data.description ?? null,
    status: "active",
    created_by: "u1",
    creator_name: "User",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    members: [MOCK_MEMBERS[0]],
  };
  MOCK_PROJECTS = [...MOCK_PROJECTS, project];
  return project;
}

export async function updateProject(id: string, data: ProjectUpdateRequest): Promise<Project> {
  await delay();
  const idx = MOCK_PROJECTS.findIndex((p) => p.id === id);
  if (idx === -1) throw new Error("Project not found");
  MOCK_PROJECTS[idx] = { ...MOCK_PROJECTS[idx], ...data, updated_at: new Date().toISOString() };
  return { ...MOCK_PROJECTS[idx] };
}

export async function deleteProject(id: string): Promise<void> {
  await delay();
  MOCK_PROJECTS = MOCK_PROJECTS.filter((p) => p.id !== id);
}

// ---------------------------------------------------------------------------
// Project Issues
// ---------------------------------------------------------------------------

export async function listProjectIssues(projectId: string): Promise<ProjectIssue[]> {
  await delay();
  return MOCK_ISSUES.filter((i) => i.project_id === projectId).map((i) => ({ ...i }));
}

export async function createProjectIssue(
  projectId: string,
  data: { title: string; description?: string; status?: string; priority?: string; assignee_id?: string },
): Promise<ProjectIssue> {
  await delay();
  const issue: ProjectIssue = {
    id: nextIssueId++,
    title: data.title,
    description: data.description ?? null,
    status: (data.status as ProjectIssue["status"]) ?? "open",
    priority: (data.priority as ProjectIssue["priority"]) ?? "medium",
    assignee_id: data.assignee_id ?? null,
    assignee_name: MOCK_MEMBERS.find((m) => m.id === data.assignee_id)?.username ?? null,
    project_id: projectId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  MOCK_ISSUES.push(issue);
  return issue;
}

export async function updateProjectIssue(
  _projectId: string,
  issueId: number,
  data: { title?: string; description?: string; status?: string; priority?: string; assignee_id?: string },
): Promise<ProjectIssue> {
  await delay();
  const idx = MOCK_ISSUES.findIndex((i) => i.id === issueId);
  if (idx === -1) throw new Error("Issue not found");
  Object.assign(MOCK_ISSUES[idx], data, { updated_at: new Date().toISOString() });
  if (data.assignee_id !== undefined) {
    MOCK_ISSUES[idx].assignee_name = MOCK_MEMBERS.find((m) => m.id === data.assignee_id)?.username ?? null;
  }
  return { ...MOCK_ISSUES[idx] };
}

export async function deleteProjectIssue(_projectId: string, issueId: number): Promise<void> {
  await delay();
  const idx = MOCK_ISSUES.findIndex((i) => i.id === issueId);
  if (idx !== -1) MOCK_ISSUES.splice(idx, 1);
}

// ---------------------------------------------------------------------------
// Project Members
// ---------------------------------------------------------------------------

export async function addProjectMember(projectId: string, email: string): Promise<ProjectMember> {
  await delay();
  const project = MOCK_PROJECTS.find((p) => p.id === projectId);
  if (!project) throw new Error("Project not found");
  const member: ProjectMember = {
    id: `u${Date.now()}`,
    email,
    username: email.split("@")[0],
    role: "member",
  };
  project.members = [...project.members, member];
  return member;
}

export async function removeProjectMember(projectId: string, memberId: string): Promise<void> {
  await delay();
  const project = MOCK_PROJECTS.find((p) => p.id === projectId);
  if (!project) throw new Error("Project not found");
  project.members = project.members.filter((m) => m.id !== memberId);
}
