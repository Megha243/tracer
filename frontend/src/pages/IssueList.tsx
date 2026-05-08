import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useIssues, useUsers } from "../hooks/useDataQueries";
import { StatsSkeleton, IssueCardSkeleton } from "../components/Skeleton";
import type { IssuePriority, IssueStatus } from "../types/api";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  priorityLabel,
  statusLabel,
} from "../utils/issueEnums";

const PAGE_SIZE = 20;

type Filters = { status: IssueStatus | ""; priority: IssuePriority | ""; assignee: string; q: string; tag: string; sort_by: string; sort_order: string };

const formatDate = (iso: string): string => {
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : iso + "Z";
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const describeIssue = (description: string | null): string => {
  const trimmed = description?.trim();
  if (!trimmed) return "No description yet.";
  return trimmed.length > 120 ? `${trimmed.slice(0, 117)}...` : trimmed;
};

const IssueList = () => {
  const [filters, setFilters] = useState<Filters>({ status: "", priority: "", assignee: "", q: "", tag: "", sort_by: "created_at", sort_order: "desc" });
  const [debouncedQ, setDebouncedQ] = useState("");
  const [offset, setOffset] = useState(0);
  const { data: users = [] } = useUsers();

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQ(filters.q.trim()), 300);
    return () => clearTimeout(handle);
  }, [filters.q]);

  const queryFilters = useMemo(() => ({
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.priority ? { priority: filters.priority } : {}),
    ...(filters.assignee ? { assignee: filters.assignee } : {}),
    ...(debouncedQ ? { q: debouncedQ } : {}),
    ...(filters.tag ? { tag: filters.tag } : {}),
    sort_by: filters.sort_by,
    sort_order: filters.sort_order,
    offset,
    limit: PAGE_SIZE,
  }), [filters.status, filters.priority, filters.assignee, debouncedQ, filters.tag, filters.sort_by, filters.sort_order, offset]);

  const { data: paginatedData, isLoading: loading, error } = useIssues(queryFilters);
  const items = paginatedData?.items ?? [];
  const total = paginatedData?.total ?? 0;

  // Reset offset when filters change
  const resetKey = useMemo(() => `${filters.status}|${filters.priority}|${filters.assignee}|${debouncedQ}|${filters.tag}|${filters.sort_by}|${filters.sort_order}`, [filters.status, filters.priority, filters.assignee, debouncedQ, filters.tag, filters.sort_by, filters.sort_order]);
  useEffect(() => { setOffset(0); }, [resetKey]);

  const stats = useMemo(() => [
    { label: "Total", value: total },
    { label: "Open (page)", value: items.filter((i) => i.status === "open").length },
    { label: "High/Critical (page)", value: items.filter((i) => i.priority === "high" || i.priority === "critical").length },
    { label: "Comments (page)", value: items.reduce((c, i) => c + (i.comments?.length ?? 0), 0) },
  ], [items, total]);

  return (
    <div className="page">
      <div className="page__header">
        <div className="page__header-left">
          <h1 className="page__title">Issues</h1>
          <p className="page__desc">Track work across all projects</p>
        </div>
        <Link to="/issues/create" className="btn btn--primary">+ Create Issue</Link>
      </div>

      {/* Stats */}
      <div className="stats" style={{ marginBottom: 16 }}>
        {stats.map((s) => (
          <div key={s.label} className="stat">
            <div className="stat__label">{s.label}</div>
            <div className="stat__value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar">
          <input
            className="input" type="search" placeholder="Search by title..."
            value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          />
          <select className="select" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value as IssueStatus | "" }))} style={{ maxWidth: 140 }}>
            <option value="">All statuses</option>
            {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select>
          <select className="select" value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value as IssuePriority | "" }))} style={{ maxWidth: 140 }}>
            <option value="">All priorities</option>
            {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{priorityLabel(p)}</option>)}
          </select>
          <select className="select" value={filters.assignee} onChange={(e) => setFilters((f) => ({ ...f, assignee: e.target.value }))} style={{ maxWidth: 160 }}>
            <option value="">All assignees</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.username}</option>)}
          </select>
          <input
            className="input" type="text" placeholder="Filter by tag..."
            value={filters.tag} onChange={(e) => setFilters((f) => ({ ...f, tag: e.target.value }))}
            style={{ maxWidth: 140 }}
          />
          <select className="select" value={filters.sort_by} onChange={(e) => setFilters((f) => ({ ...f, sort_by: e.target.value }))} style={{ maxWidth: 150 }}>
            <option value="created_at">Sort: Created</option>
            <option value="updated_at">Sort: Updated</option>
            <option value="title">Sort: Title</option>
            <option value="priority">Sort: Priority</option>
            <option value="status">Sort: Status</option>
          </select>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setFilters((f) => ({ ...f, sort_order: f.sort_order === "asc" ? "desc" : "asc" }))}
            aria-label={`Sort ${filters.sort_order === "asc" ? "descending" : "ascending"}`}
            title={filters.sort_order === "asc" ? "Ascending — click for descending" : "Descending — click for ascending"}
          >
            {filters.sort_order === "asc" ? "\u2191" : "\u2193"}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setFilters({ status: "", priority: "", assignee: "", q: "", tag: "", sort_by: "created_at", sort_order: "desc" })}>
            Clear
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert" style={{ marginBottom: 12 }}>
          <span style={{ flex: 1 }}>Failed to load issues.</span>
        </div>
      )}

      {loading && !error && (
        <>
          <StatsSkeleton />
          <IssueCardSkeleton count={5} />
        </>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="empty">
          <p className="empty__title">No issues found</p>
          <p className="empty__desc">Try broadening the search or create a new issue.</p>
        </div>
      )}

      {!error && items.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {items.map((issue) => (
            <Link key={issue.id} to={`/issues/${issue.id}`} style={{ textDecoration: "none" }}>
              <div className="card card--padded" style={{ display: "flex", alignItems: "flex-start", gap: 12, transition: "border-color var(--transition)" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
                    <span className={`badge badge--${issue.status}`}>{statusLabel(issue.status)}</span>
                    <span className={`badge badge--${issue.priority}`}>{priorityLabel(issue.priority)}</span>
                    <span style={{ fontSize: 11, color: "var(--c-text-muted)", fontFamily: "var(--font-mono)" }}>#{issue.id}</span>
                  </div>
                  <div style={{ fontWeight: 500, fontSize: 14, color: "var(--c-text-strong)", marginBottom: 2 }}>{issue.title}</div>
                  <p style={{ fontSize: 12, color: "var(--c-text-muted)", lineHeight: 1.4 }}>{describeIssue(issue.description)}</p>
                  {issue.tags.length > 0 && (
                    <div className="tag-list" style={{ marginTop: 4 }}>
                      {issue.tags.map((t) => <span key={t.id} className="tag-chip">{t.name}</span>)}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, fontSize: 11, color: "var(--c-text-muted)", flexShrink: 0 }}>
                  <span>{formatDate(issue.updated_at)}</span>
                  <span>{issue.assignee_name ?? "Unassigned"}</span>
                  <span>{issue.comments.length} comments</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!error && items.length > 0 && (
        <div className="pagination" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn--secondary btn--sm" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}>Previous</button>
          <span>Showing {offset + 1}-{offset + items.length} of {total}</span>
          <button type="button" className="btn btn--secondary btn--sm" disabled={offset + items.length >= total} onClick={() => setOffset((o) => o + PAGE_SIZE)}>Next</button>
        </div>
      )}
    </div>
  );
};

export default IssueList;
