import { useState, useMemo } from "react";
import type { Issue } from "../../types/api";
import type { ProjectMember } from "../../types/project";

type Props = {
  issues: Issue[];
  members: ProjectMember[];
  onCreateIssue: () => void;
  onEditIssue: (issue: Issue) => void;
  onViewIssue: (issue: Issue) => void;
  onDeleteIssue: (id: number) => void;
};

const statusLabel = (s: string) =>
  s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);

const priorityLabel = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

type SortKey = "title" | "status" | "priority" | "assignee";

const STATUS_ORDER: Record<string, number> = { open: 0, in_progress: 1, closed: 2 };
const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

const ProjectList = ({ issues, members, onCreateIssue, onEditIssue, onViewIssue, onDeleteIssue }: Props) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Issue["status"] | "">("");
  const [priorityFilter, setPriorityFilter] = useState<Issue["priority"] | "">("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("priority");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const filtered = useMemo(() => {
    return issues.filter((i) => {
      if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (statusFilter && i.status !== statusFilter) return false;
      if (priorityFilter && i.priority !== priorityFilter) return false;
      if (assigneeFilter && i.assignee_id !== assigneeFilter) return false;
      return true;
    });
  }, [issues, search, statusFilter, priorityFilter, assigneeFilter]);

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp: number;
      if (sortKey === "title") {
        cmp = a.title.localeCompare(b.title);
      } else if (sortKey === "status") {
        cmp = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      } else if (sortKey === "priority") {
        cmp = (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
      } else {
        cmp = (a.assignee_name ?? "zzz").localeCompare(b.assignee_name ?? "zzz");
      }
      return cmp * dir;
    });
  }, [filtered, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const PRIORITIES: Issue["priority"][] = ["low", "medium", "high", "critical"];
  const STATUSES: Issue["status"][] = ["open", "in_progress", "closed"];

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 16 }}>
        <input
          className="proj-input"
          type="search"
          placeholder="Search issues..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 220, padding: "8px 12px", fontSize: 13 }}
        />
        <select
          className="proj-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as Issue["status"] | "")}
          style={{ maxWidth: 140, padding: "8px 10px", fontSize: 13 }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
        <select
          className="proj-select"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as Issue["priority"] | "")}
          style={{ maxWidth: 140, padding: "8px 10px", fontSize: 13 }}
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{priorityLabel(p)}</option>
          ))}
        </select>
        <select
          className="proj-select"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          style={{ maxWidth: 160, padding: "8px 10px", fontSize: 13 }}
        >
          <option value="">All assignees</option>
          {members.map((m) => (
            <option key={m.user_id} value={m.user_id}>{m.username ?? m.user_id}</option>
          ))}
        </select>
        <div style={{ marginLeft: "auto" }}>
          <button type="button" className="proj-btn proj-btn--sm" onClick={onCreateIssue}>
            + Add Issue
          </button>
        </div>
      </div>

      {/* Sort bar */}
      <div style={{ display: "flex", gap: 16, fontSize: 12, fontWeight: 600, color: "var(--text-soft)", marginBottom: 8, padding: "0 4px" }}>
        {(["title", "status", "priority", "assignee"] as SortKey[]).map((k) => (
          <button
            key={k}
            type="button"
            style={{ background: "none", border: 0, font: "inherit", color: sortKey === k ? "var(--accent)" : "inherit", cursor: "pointer", padding: 0 }}
            onClick={() => toggleSort(k)}
          >
            {k.charAt(0).toUpperCase() + k.slice(1)}
            {sortKey === k && (sortDir === "asc" ? " ↑" : " ↓")}
          </button>
        ))}
      </div>

      {/* Issue rows */}
      {sorted.length === 0 ? (
        <div className="proj-info" style={{ padding: 24 }}>
          <p style={{ margin: 0, color: "var(--text-soft)" }}>
            {issues.length === 0
              ? "No issues yet. Create your first issue to get started."
              : "No issues match the current filters."}
          </p>
        </div>
      ) : (
        <div className="proj-issue-list">
          {sorted.map((issue) => (
            <div key={issue.id} className="proj-issue-row">
              <span
                className="proj-issue-row-title"
                onClick={() => onViewIssue(issue)}
                onKeyDown={(e) => { if (e.key === "Enter") onViewIssue(issue); }}
                role="button"
                tabIndex={0}
              >
                {issue.title}
              </span>
              <span className={`proj-badge proj-badge--${issue.status}`}>
                {statusLabel(issue.status)}
              </span>
              <span className={`proj-badge proj-badge--${issue.priority}`}>
                {priorityLabel(issue.priority)}
              </span>
              <span style={{ fontSize: 13, color: "var(--text-soft)" }}>
                {issue.assignee_name ?? "Unassigned"}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="proj-btn proj-btn--ghost proj-btn--sm"
                  onClick={() => onEditIssue(issue)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="proj-btn proj-btn--danger proj-btn--sm"
                  onClick={() => onDeleteIssue(issue.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProjectList;
