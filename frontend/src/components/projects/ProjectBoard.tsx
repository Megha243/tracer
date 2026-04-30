import { useState, useRef, useCallback, memo } from "react";
import { List } from "react-window";
import type { Issue } from "../../types/api";
import type { ProjectMember } from "../../types/project";

type Props = {
  issues: Issue[];
  members: ProjectMember[];
  onCreateIssue: () => void;
  onEditIssue: (issue: Issue) => void;
  onViewIssue: (issue: Issue) => void;
  onDeleteIssue: (id: number) => void;
  onStatusChange: (issueId: number, newStatus: Issue["status"]) => Promise<void>;
};

type Column = { key: Issue["status"]; label: string };

const COLUMNS: Column[] = [
  { key: "open", label: "Open" },
  { key: "in_progress", label: "In Progress" },
  { key: "closed", label: "Closed" },
];

const PRIORITIES: Issue["priority"][] = ["low", "medium", "high", "critical"];
const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const CARD_HEIGHT = 76;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Virtualized card row
const CardRow = memo(({ index, style, data }: { index: number; style: React.CSSProperties; data: { items: Issue[]; onView: (i: Issue) => void; onDragStart: (id: number) => void; onDragEnd: () => void } }) => {
  const issue = data.items[index];
  return (
    <div style={{ ...style, padding: "0 0 6px" }}>
      <div
        className="board__card"
        draggable
        onDragStart={() => data.onDragStart(issue.id)}
        onDragEnd={data.onDragEnd}
        onClick={() => data.onView(issue)}
        onKeyDown={(e) => { if (e.key === "Enter") data.onView(issue); }}
        role="button"
        tabIndex={0}
      >
        <div className="board__card-title">{issue.title}</div>
        <div className="board__card-meta">
          <span className={`badge badge--${issue.priority}`}>{capitalize(issue.priority)}</span>
          {issue.assignee_name && <span>{issue.assignee_name}</span>}
          <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 11 }}>#{issue.id}</span>
        </div>
      </div>
    </div>
  );
});

const ProjectBoard = ({ issues, members, onCreateIssue, onViewIssue, onStatusChange }: Props) => {
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<Issue["priority"] | "">("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [sortBy, setSortBy] = useState<"priority" | "updated" | "title">("priority");

  // Drag state
  const dragItemId = useRef<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<Issue["status"] | null>(null);

  const onDragStart = useCallback((issueId: number) => { dragItemId.current = issueId; }, []);
  const onDragOver = useCallback((e: React.DragEvent, colKey: Issue["status"]) => {
    e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDragOverCol(colKey);
  }, []);
  const onDragLeave = useCallback(() => { setDragOverCol(null); }, []);
  const onDrop = useCallback((colKey: Issue["status"]) => {
    const id = dragItemId.current;
    dragItemId.current = null;
    setDragOverCol(null);
    if (id === null) return;
    const issue = issues.find((i) => i.id === id);
    if (!issue || issue.status === colKey) return;
    void onStatusChange(id, colKey);
  }, [issues, onStatusChange]);
  const onDragEnd = useCallback(() => { dragItemId.current = null; setDragOverCol(null); }, []);

  // Apply filters
  const filtered = issues.filter((i) => {
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (priorityFilter && i.priority !== priorityFilter) return false;
    if (assigneeFilter && i.assignee_id !== assigneeFilter) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "priority") return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
    if (sortBy === "updated") return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    return a.title.localeCompare(b.title);
  });

  const grouped = COLUMNS.map((col) => ({ ...col, items: sorted.filter((i) => i.status === col.key) }));

  return (
    <div>
      {/* Toolbar */}
      <div className="toolbar" style={{ border: 0, padding: "0 0 12px" }}>
        <input className="input" type="search" placeholder="Search issues..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 220 }} />
        <select className="select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as Issue["priority"] | "")} style={{ maxWidth: 140 }}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{capitalize(p)}</option>)}
        </select>
        <select className="select" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} style={{ maxWidth: 160 }}>
          <option value="">All assignees</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.username ?? m.user_id}</option>)}
        </select>
        <select className="select" value={sortBy} onChange={(e) => setSortBy(e.target.value as "priority" | "updated" | "title")} style={{ maxWidth: 150 }}>
          <option value="priority">Sort: Priority</option>
          <option value="updated">Sort: Updated</option>
          <option value="title">Sort: Title</option>
        </select>
        <div style={{ marginLeft: "auto" }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={onCreateIssue}>+ Add Issue</button>
        </div>
      </div>

      {/* Kanban columns */}
      <div className="board">
        {grouped.map((col) => (
          <div
            key={col.key}
            className={`board__col${dragOverCol === col.key ? " board__col--dragover" : ""}`}
            onDragOver={(e) => onDragOver(e, col.key)}
            onDragLeave={onDragLeave}
            onDrop={() => onDrop(col.key)}
          >
            <div className="board__col-head">
              <span className="board__col-title">{col.label}</span>
              <span className="board__col-count">{col.items.length}</span>
            </div>

            {col.items.length === 0 ? (
              <div className="board__empty">
                {dragOverCol === col.key ? "Drop here" : "No issues"}
              </div>
            ) : col.items.length > 20 ? (
              <List
                height={Math.min(col.items.length * CARD_HEIGHT, 500)}
                width="100%"
                itemCount={col.items.length}
                itemSize={CARD_HEIGHT}
                itemData={{ items: col.items, onView: onViewIssue, onDragStart, onDragEnd }}
              >
                {CardRow}
              </List>
            ) : (
              col.items.map((issue) => (
                <div
                  key={issue.id}
                  className="board__card"
                  draggable
                  onDragStart={() => onDragStart(issue.id)}
                  onDragEnd={onDragEnd}
                  onClick={() => onViewIssue(issue)}
                  onKeyDown={(e) => { if (e.key === "Enter") onViewIssue(issue); }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="board__card-title">{issue.title}</div>
                  <div className="board__card-meta">
                    <span className={`badge badge--${issue.priority}`}>{capitalize(issue.priority)}</span>
                    {issue.assignee_name && <span>{issue.assignee_name}</span>}
                    <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", fontSize: 11 }}>#{issue.id}</span>
                  </div>
                </div>
              ))
            )}

            <button type="button" className="board__add-btn" onClick={onCreateIssue}>+ Add</button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default memo(ProjectBoard);
