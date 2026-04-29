import { useState, useRef, useCallback } from "react";
import type { ProjectIssue, ProjectMember } from "../../types/project";

type Props = {
  issues: ProjectIssue[];
  members: ProjectMember[];
  onCreateIssue: () => void;
  onEditIssue: (issue: ProjectIssue) => void;
  onViewIssue: (issue: ProjectIssue) => void;
  onDeleteIssue: (id: number) => void;
  onStatusChange: (issueId: number, newStatus: ProjectIssue["status"]) => Promise<void>;
};

type Column = {
  key: ProjectIssue["status"];
  label: string;
};

const COLUMNS: Column[] = [
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In Progress" },
  { key: "closed", label: "Closed" },
];

const PRIORITIES: ProjectIssue["priority"][] = ["low", "medium", "high", "critical"];

const priorityLabel = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

const ProjectBoard = ({
  issues,
  members,
  onCreateIssue,
  onViewIssue,
  onStatusChange,
}: Props) => {
  // ── Filters / search / sort ────────────────────────────
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<ProjectIssue["priority"] | "">("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [sortBy, setSortBy] = useState<"priority" | "updated" | "title">("priority");

  // ── Drag state ─────────────────────────────────────────
  const dragItemId = useRef<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ProjectIssue["status"] | null>(null);

  const onDragStart = useCallback((issueId: number) => {
    dragItemId.current = issueId;
  }, []);

  const onDragOver = useCallback((e: React.DragEvent, colKey: ProjectIssue["status"]) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverCol(colKey);
  }, []);

  const onDragLeave = useCallback(() => {
    setDragOverCol(null);
  }, []);

  const onDrop = useCallback(
    (colKey: ProjectIssue["status"]) => {
      const id = dragItemId.current;
      dragItemId.current = null;
      setDragOverCol(null);
      if (id === null) return;
      const issue = issues.find((i) => i.id === id);
      if (!issue || issue.status === colKey) return;
      void onStatusChange(id, colKey);
    },
    [issues, onStatusChange],
  );

  const onDragEnd = useCallback(() => {
    dragItemId.current = null;
    setDragOverCol(null);
  }, []);

  // ── Apply filters ──────────────────────────────────────
  const filtered = issues.filter((i) => {
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (priorityFilter && i.priority !== priorityFilter) return false;
    if (assigneeFilter && i.assignee_id !== assigneeFilter) return false;
    return true;
  });

  // ── Sort ───────────────────────────────────────────────
  const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "priority") return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
    if (sortBy === "updated") return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    return a.title.localeCompare(b.title);
  });

  const grouped = COLUMNS.map((col) => ({
    ...col,
    items: sorted.filter((i) => i.status === col.key),
  }));

  // Unique assignees for filter dropdown
  const assignees = Array.from(
    new Map(members.map((m) => [m.id, m])).values(),
  );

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
        <select
          className="proj-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "priority" | "updated" | "title")}
          style={{ maxWidth: 150, padding: "8px 10px", fontSize: 13 }}
        >
          <option value="priority">Sort: Priority</option>
          <option value="updated">Sort: Updated</option>
          <option value="title">Sort: Title</option>
        </select>
        <div style={{ marginLeft: "auto" }}>
          <button type="button" className="proj-btn proj-btn--sm" onClick={onCreateIssue}>
            + Add Issue
          </button>
        </div>
      </div>

      {/* ── Kanban columns ─────────────────────────────────── */}
      <div className="proj-board">
        {grouped.map((col) => (
          <div
            key={col.key}
            className={`proj-board-col${dragOverCol === col.key ? " proj-board-col--dragover" : ""}`}
            onDragOver={(e) => onDragOver(e, col.key)}
            onDragLeave={onDragLeave}
            onDrop={() => onDrop(col.key)}
          >
            <div className="proj-board-col-header">
              <span className="proj-board-col-title">{col.label}</span>
              <span className="proj-board-col-count">{col.items.length}</span>
            </div>

            {col.items.length === 0 ? (
              <div className="proj-board-empty">
                {dragOverCol === col.key ? "Drop here" : "No issues"}
              </div>
            ) : (
              col.items.map((issue) => (
                <div
                  key={issue.id}
                  className="proj-board-card"
                  draggable
                  onDragStart={() => onDragStart(issue.id)}
                  onDragEnd={onDragEnd}
                  onClick={() => onViewIssue(issue)}
                  onKeyDown={(e) => { if (e.key === "Enter") onViewIssue(issue); }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="proj-board-card-title">{issue.title}</div>
                  <div className="proj-board-card-meta">
                    <span className={`proj-badge proj-badge--${issue.priority}`}>
                      {priorityLabel(issue.priority)}
                    </span>
                    {issue.assignee_name && (
                      <span>{issue.assignee_name}</span>
                    )}
                    <span style={{ marginLeft: "auto", fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-soft)" }}>
                      #{issue.id}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProjectBoard;
