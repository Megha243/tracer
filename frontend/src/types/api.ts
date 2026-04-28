export type IssueStatus = "open" | "in_progress" | "closed" | "to_do";
export type IssuePriority = "low" | "medium" | "high" | "critical";

export interface User {
  id: string;
  email: string;
  username: string;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
}

export interface Tag {
  id: number;
  name: string;
  issue_id: number;
}

export interface Comment {
  id: number;
  body: string;
  issue_id: number;
  author_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface Issue {
  id: number;
  title: string;
  description: string | null;
  status: IssueStatus;
  priority: IssuePriority;
  assignee_id: number | null;
  created_by: number;
  created_at: string;
  updated_at: string;
  tags: Tag[];
  comments: Comment[];
}

export interface IssueCreateRequest {
  title: string;
  description?: string | null;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_id?: number | null;
}

export interface IssueUpdateRequest {
  title?: string;
  description?: string | null;
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee_id?: number | null;
}

export interface IssueFilters {
  status?: IssueStatus;
  priority?: IssuePriority;
  assignee?: number;
  q?: string;
}

export interface CommentCreateRequest {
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
