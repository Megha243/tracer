export type ProjectStatus = "active" | "archived" | "in_progress";

export interface ProjectMember {
  id: string;
  email: string;
  username: string;
  role: "owner" | "member";
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description: string | null;
  status: ProjectStatus;
  created_by: string;
  creator_name: string | null;
  created_at: string;
  updated_at: string;
  members: ProjectMember[];
}

export interface ProjectCreateRequest {
  name: string;
  description?: string | null;
  member_emails?: string[];
}

export interface ProjectUpdateRequest {
  name?: string;
  key?: string;
  description?: string | null;
}

export interface ProjectIssue {
  id: number;
  title: string;
  description: string | null;
  status: "open" | "in_progress" | "closed";
  priority: "low" | "medium" | "high" | "critical";
  assignee_id: string | null;
  assignee_name: string | null;
  project_id: string;
  created_at: string;
  updated_at: string;
}
