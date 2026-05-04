export interface ProjectTag {
  id: number;
  project_id: number;
  name: string;
}

export interface ProjectMember {
  user_id: string;
  username: string | null;
  added_at: string;
  is_owner?: boolean;
}

export interface ProjectInvitation {
  id: number;
  token: string;
  project_id: number;
  invitee_email: string;
  invitee_id: string | null;
  invited_by: string;
  inviter_name: string | null;
  project_title: string | null;
  status: "pending" | "accepted" | "revoked";
  created_at: string;
  resolved_at: string | null;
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
  is_pinned: boolean;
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
