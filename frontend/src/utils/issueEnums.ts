import type { IssuePriority, IssueStatus } from "../types/api";

export const ISSUE_STATUSES = ["open", "in_progress", "closed"] as const;
export const ISSUE_PRIORITIES = ["low", "medium", "high", "critical"] as const;

export type DisplayableStatus = (typeof ISSUE_STATUSES)[number];
export type DisplayablePriority = (typeof ISSUE_PRIORITIES)[number];

export const STATUS_LABELS: Record<DisplayableStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  closed: "Closed",
};

export const PRIORITY_LABELS: Record<DisplayablePriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export function statusLabel(status: IssueStatus): string {
  return STATUS_LABELS[status as DisplayableStatus] ?? status;
}

export function priorityLabel(priority: IssuePriority): string {
  return PRIORITY_LABELS[priority as DisplayablePriority] ?? priority;
}
