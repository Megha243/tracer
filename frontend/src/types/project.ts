export interface ProjectMember {
  user_id: string;
  username: string | null;
  added_at: string;
}

export interface Project {
  id: number;
  title: string;
  description: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  members: ProjectMember[];
  issue_count: number;
}

export interface ProjectCreateRequest {
  title: string;
  description?: string | null;
  member_emails?: string[];
}

export interface ProjectUpdateRequest {
  title?: string;
  description?: string | null;
}

/** Re-export issue types from the main api types for convenience */
export type { Issue as ProjectIssue } from "./api";
