import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import * as issuesApi from "../api/issues";
import type { Issue, IssuePriority, IssueStatus } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  priorityLabel,
  statusLabel,
} from "../utils/issueEnums";

const PAGE_SIZE = 20;

type Filters = { status: IssueStatus | ""; priority: IssuePriority | ""; q: string };

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const describeIssue = (description: string | null): string => {
  const trimmed = description?.trim();
  if (!trimmed) return "No description yet.";
  return trimmed.length > 120 ? `${trimmed.slice(0, 117)}...` : trimmed;
};

const IssueList = () => {
  const [filters, setFilters] = useState<Filters>({ status: "", priority: "", q: "" });
  const [debouncedQ, setDebouncedQ] = useState("");
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedQ(filters.q.trim()), 300);
    return () => clearTimeout(handle);
  }, [filters.q]);

  const resetKey = useMemo(() => `${filters.status}|${filters.priority}|${debouncedQ}`, [filters.status, filters.priority, debouncedQ]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null);
    const params: Record<string, string | number> = { offset, limit: PAGE_SIZE };
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (debouncedQ) params.q = debouncedQ;

    issuesApi.listIssues(params as Parameters<typeof issuesApi.listIssues>[0])
      .then((rows) => { if (!cancelled) setItems(rows); })
      .catch((err) => { if (!cancelled) setError(extractErrorMessage(err, "Failed to load issues.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [filters.status, filters.priority, debouncedQ, offset, reloadKey]);

  useEffect(() => { setOffset(0); }, [resetKey]);

  const stats = useMemo(() => [
    { label: "Total", value: items.length },
    { label: "Open", value: items.filter((i) => i.status === "open").length },
    { label: "High Priority", value: items.filter((i) => i.priority === "high" || i.priority === "critical").length },
    { label: "Comments", value: items.reduce((c, i) => c + i.comments.length, 0) },
  ], [items]);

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
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setFilters({ status: "", priority: "", q: "" }); setReloadKey((k) => k + 1); }}>
            Clear
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert--error" role="alert" style={{ marginBottom: 12 }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
        </div>
      )}

      {loading && !error && <p style={{ fontSize: 13, color: "var(--c-text-muted)", padding: "16px 0" }}>Loading...</p>}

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
          <span>Showing {offset + 1}-{offset + items.length}</span>
          <button type="button" className="btn btn--secondary btn--sm" disabled={items.length < PAGE_SIZE} onClick={() => setOffset((o) => o + PAGE_SIZE)}>Next</button>
        </div>
      )}
    </div>
  );
};

export default IssueList;
