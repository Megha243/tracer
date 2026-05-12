export type IssueStatus = "open" | "in_progress" | "closed";
export type IssuePriority = "low" | "medium" | "high" | "critical";
export type UserRole = "owner" | "dev";

export interface User {
  id: string;
  email: string;
  username: string;
  is_active: boolean;
  is_verified: boolean;
  role: UserRole;
  created_at: string;
}

export interface OwnedProject {
  id: number;
  title: string;
}

export interface UserWithProjects extends User {
  owned_projects: OwnedProject[];
}

export interface Tag {
  id: number;
  name: string;
}

export interface Comment {
  id: number;
  body: string;
  issue_id: number;
  author_id: string | null;
  parent_id: number | null;
  author_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Issue {
  id: number;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  assignee_id: string | null;
  assignee_name: string | null;
  created_by: string;
  creator_name: string | null;
  project_id: number | null;
  created_at: string;
  updated_at: string;
  tags: Tag[];
  comments: Comment[];
}

export interface IssueCreateRequest {
  title: string;
  description: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_id?: string | null;
  project_id?: number;
  tags?: string[];
}

export interface IssueUpdateRequest {
  title?: string;
  description?: string | null;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_id?: string | null;
  tags?: string[];
}

export interface IssueFilters {
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee?: string;
  q?: string;
  tag?: string;
  offset?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: string;
  project_id?: number;
}

export interface PaginatedIssueList {
  items: Issue[];
  total: number;
  offset: number;
  limit: number;
}

export interface CommentCreateRequest {
  body: string;
  parent_id?: number | null;
}

export interface CommentUpdateRequest {
  body: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export type LoginResponse = TokenPair;
export type RefreshResponse = TokenPair;

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
}
