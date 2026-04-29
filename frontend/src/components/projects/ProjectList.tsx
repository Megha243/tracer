import { useState, useMemo } from "react";
import type { ProjectIssue, ProjectMember } from "../../types/project";

type Props = {
  issues: ProjectIssue[];
  members: ProjectMember[];
  onCreateIssue: () => void;
  onEditIssue: (issue: ProjectIssue) => void;
  onViewIssue: (issue: ProjectIssue) => void;
  onDeleteIssue: (id: number) => void;
};

const statusLabel = (s: string) =>
  s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);

const priorityLabel = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

type SortKey = "title" | "status" | "priority" | "assignee" | "updated";

const STATUSES: ProjectIssue["status"][] = ["open", "in_progress", "closed"];
const PRIORITIES: ProjectIssue["priority"][] = ["low", "medium", "high", "critical"];
const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const STATUS_ORDER: Record<string, number> = { open: 0, in_progress: 1, closed: 2 };

const ProjectList = ({ issues, members, onCreateIssue, onEditIssue, onViewIssue, onDeleteIssue }: Props) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectIssue["status"] | "">("");
  const [priorityFilter, setPriorityFilter] = useState<ProjectIssue["priority"] | "">("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("priority");
  const [sortAsc, setSortAsc] = useState(true);

  const assignees = Array.from(
    new Map(members.map((m) => [m.id, m])).values(),
  );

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
    const dir = sortAsc ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "title":
          cmp = a.title.localeCompare(b.title);
          break;
        case "status":
          cmp = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
          break;
        case "priority":
          cmp = (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
          break;
        case "assignee":
          cmp = (a.assignee_name ?? "zzz").localeCompare(b.assignee_name ?? "zzz");
          break;
        case "updated":
          cmp = new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
          break;
      }
      return cmp * dir;
    });
  }, [filtered, sortBy, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((v) => !v);
    } else {
      setSortBy(key);
      setSortAsc(true);
    }
  };

  const sortIndicator = (key: SortKey) => {
    if (sortBy !== key) return "";
    return sortAsc ? " ^" : " v";
  };

  return (
    <div>
      {/* ── Toolbar ────────────────────────────────────────── */}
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
          onChange={(e) => setStatusFilter(e.target.value as ProjectIssue["status"] | "")}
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
          onChange={(e) => setPriorityFilter(e.target.value as ProjectIssue["priority"] | "")}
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
          {assignees.map((m) => (
            <option key={m.id} value={m.id}>{m.username}</option>
          ))}
        </select>
        <div style={{ marginLeft: "auto" }}>
          <button type="button" className="proj-btn proj-btn--sm" onClick={onCreateIssue}>
            + Add Issue
          </button>
        </div>
      </div>

      {/* ── Sortable column headers ────────────────────────── */}
      {sorted.length > 0 && (
        <div
          className="proj-issue-row"
          style={{ background: "transparent", border: "none", padding: "0 16px 6px", cursor: "pointer", fontFamily: "var(--mono)", fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--text-soft)" }}
        >
          <span onClick={() => toggleSort("title")}>Title{sortIndicator("title")}</span>
          <span onClick={() => toggleSort("status")}>Status{sortIndicator("status")}</span>
          <span onClick={() => toggleSort("priority")}>Priority{sortIndicator("priority")}</span>
          <span onClick={() => toggleSort("assignee")}>Assignee{sortIndicator("assignee")}</span>
          <span>Actions</span>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="proj-empty" style={{ padding: "20px 0" }}>
          <p style={{ color: "var(--text-soft)" }}>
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
