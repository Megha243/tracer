import { useState, useMemo, memo } from "react";
import type { Issue } from "../../types/api";
import type { ProjectMember } from "../../types/project";
import { statusLabel } from "../../utils/issueEnums";

type Props = {
  issues: Issue[];
  members: ProjectMember[];
  onCreateIssue: () => void;
  onEditIssue: (issue: Issue) => void;
  onViewIssue: (issue: Issue) => void;
  onDeleteIssue: (id: number) => void;
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type SortKey = "title" | "status" | "priority" | "assignee";
const STATUS_ORDER: Record<string, number> = { open: 0, in_progress: 1, closed: 2 };
const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const PRIORITIES: Issue["priority"][] = ["low", "medium", "high", "critical"];
const STATUSES: Issue["status"][] = ["open", "in_progress", "closed"];

const ProjectList = ({ issues, members, onCreateIssue, onEditIssue, onViewIssue, onDeleteIssue }: Props) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<Issue["status"] | "">("");
  const [priorityFilter, setPriorityFilter] = useState<Issue["priority"] | "">("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("priority");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // Collect unique tag names across all issues for the filter dropdown
  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const i of issues) {
      for (const t of i.tags) set.add(t.name);
    }
    return [...set].sort();
  }, [issues]);

  const filtered = useMemo(() => issues.filter((i) => {
    if (search && !i.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && i.status !== statusFilter) return false;
    if (priorityFilter && i.priority !== priorityFilter) return false;
    if (assigneeFilter && i.assignee_id !== assigneeFilter) return false;
    if (tagFilter && !i.tags.some((t) => t.name === tagFilter)) return false;
    return true;
  }), [issues, search, statusFilter, priorityFilter, assigneeFilter, tagFilter]);

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp: number;
      if (sortKey === "title") cmp = a.title.localeCompare(b.title);
      else if (sortKey === "status") cmp = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      else if (sortKey === "priority") cmp = (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
      else cmp = (a.assignee_name ?? "zzz").localeCompare(b.assignee_name ?? "zzz");
      return cmp * dir;
    });
  }, [filtered, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  return (
    <div>
      {/* Toolbar */}
      <div className="toolbar" style={{ border: 0, padding: "0 0 12px" }}>
        <input className="input" type="search" placeholder="Search issues..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 220 }} />
        <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as Issue["status"] | "")} style={{ maxWidth: 140 }}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
        <select className="select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as Issue["priority"] | "")} style={{ maxWidth: 140 }}>
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{capitalize(p)}</option>)}
        </select>
        <select className="select" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} style={{ maxWidth: 160 }}>
          <option value="">All assignees</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.username ?? m.user_id}</option>)}
        </select>
        {allTags.length > 0 && (
          <select className="select" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} style={{ maxWidth: 140 }}>
            <option value="">All tags</option>
            {allTags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
        <div style={{ marginLeft: "auto" }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={onCreateIssue}>+ Add Issue</button>
        </div>
      </div>

      {/* Sort header */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto auto", gap: 10, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--c-text-muted)", marginBottom: 6, padding: "0 12px" }}>
        <button
          type="button"
          style={{ background: "none", border: 0, font: "inherit", fontSize: "inherit", fontWeight: "inherit", letterSpacing: "inherit", textTransform: "inherit" as "uppercase", color: sortKey === "title" ? "var(--c-primary)" : "inherit", cursor: "pointer", padding: 0, textAlign: "left" }}
          onClick={() => toggleSort("title")}
        >
          Title{sortKey === "title" && (sortDir === "asc" ? " \u2191" : " \u2193")}
        </button>
        <button
          type="button"
          style={{ background: "none", border: 0, font: "inherit", fontSize: "inherit", fontWeight: "inherit", letterSpacing: "inherit", textTransform: "inherit" as "uppercase", color: sortKey === "status" ? "var(--c-primary)" : "inherit", cursor: "pointer", padding: 0, minWidth: 80, textAlign: "center" }}
          onClick={() => toggleSort("status")}
        >
          Status{sortKey === "status" && (sortDir === "asc" ? " \u2191" : " \u2193")}
        </button>
        <button
          type="button"
          style={{ background: "none", border: 0, font: "inherit", fontSize: "inherit", fontWeight: "inherit", letterSpacing: "inherit", textTransform: "inherit" as "uppercase", color: sortKey === "priority" ? "var(--c-primary)" : "inherit", cursor: "pointer", padding: 0, minWidth: 70, textAlign: "center" }}
          onClick={() => toggleSort("priority")}
        >
          Priority{sortKey === "priority" && (sortDir === "asc" ? " \u2191" : " \u2193")}
        </button>
        <button
          type="button"
          style={{ background: "none", border: 0, font: "inherit", fontSize: "inherit", fontWeight: "inherit", letterSpacing: "inherit", textTransform: "inherit" as "uppercase", color: sortKey === "assignee" ? "var(--c-primary)" : "inherit", cursor: "pointer", padding: 0, minWidth: 80, textAlign: "left" }}
          onClick={() => toggleSort("assignee")}
        >
          Assignee{sortKey === "assignee" && (sortDir === "asc" ? " \u2191" : " \u2193")}
        </button>
        <span style={{ minWidth: 100 }} />
      </div>

      {/* List */}
      {sorted.length === 0 ? (
        <div className="empty" style={{ padding: 32 }}>
          <p style={{ margin: 0, fontSize: 13, color: "var(--c-text-muted)" }}>
            {issues.length === 0 ? "No issues yet. Create your first issue to get started." : "No issues match the current filters."}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {sorted.map((issue) => (
            <div
              key={issue.id}
              style={{ display: "grid", gridTemplateColumns: "1fr auto auto auto auto", gap: 10, alignItems: "center", padding: "8px 12px", border: "1px solid var(--c-border)", borderRadius: "var(--radius)", background: "var(--c-surface)", transition: "border-color var(--transition)" }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--c-border-strong)")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--c-border)")}
            >
              <span
                style={{ fontWeight: 500, fontSize: 13, color: "var(--c-text-strong)", cursor: "pointer" }}
                onClick={() => onViewIssue(issue)}
                onKeyDown={(e) => { if (e.key === "Enter") onViewIssue(issue); }}
                role="button"
                tabIndex={0}
              >
                {issue.title}
                {issue.tags.length > 0 && (
                  <span style={{ marginLeft: 6 }}>
                    {issue.tags.map((t) => (
                      <span key={t.id} className="tag-chip" style={{ fontSize: 10, marginRight: 3 }}>{t.name}</span>
                    ))}
                  </span>
                )}
              </span>
              <span className={`badge badge--${issue.status}`} style={{ minWidth: 80, textAlign: "center" }}>{statusLabel(issue.status)}</span>
              <span className={`badge badge--${issue.priority}`} style={{ minWidth: 70, textAlign: "center" }}>{capitalize(issue.priority)}</span>
              <span style={{ fontSize: 12, color: "var(--c-text-muted)", minWidth: 80 }}>{issue.assignee_name ?? "Unassigned"}</span>
              <div style={{ display: "flex", gap: 4 }}>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => onEditIssue(issue)}>Edit</button>
                <button type="button" className="btn btn--danger btn--sm" onClick={() => onDeleteIssue(issue.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default memo(ProjectList);
