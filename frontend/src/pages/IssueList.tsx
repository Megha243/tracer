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
import "./issues.css";

const PAGE_SIZE = 20;

type Filters = {
  status: IssueStatus | "";
  priority: IssuePriority | "";
  q: string;
};

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const describeIssue = (description: string | null): string => {
  const trimmed = description?.trim();
  if (!trimmed) {
    return "No description yet. Add context so teammates can act faster.";
  }

  return trimmed.length > 150 ? `${trimmed.slice(0, 147)}...` : trimmed;
};

const IssueList = () => {
  const [filters, setFilters] = useState<Filters>({
    status: "",
    priority: "",
    q: "",
  });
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

  const resetKey = useMemo(
    () => `${filters.status}|${filters.priority}|${debouncedQ}`,
    [filters.status, filters.priority, debouncedQ],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params: Record<string, string | number> = {
      offset,
      limit: PAGE_SIZE,
    };
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (debouncedQ) params.q = debouncedQ;

    issuesApi
      .listIssues(params as Parameters<typeof issuesApi.listIssues>[0])
      .then((rows) => {
        if (cancelled) return;
        setItems(rows);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractErrorMessage(err, "Failed to load issues."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filters.status, filters.priority, debouncedQ, offset, reloadKey]);

  useEffect(() => {
    setOffset(0);
  }, [resetKey]);

  const retry = () => setReloadKey((k) => k + 1);

  const stats = useMemo(() => {
    const openCount = items.filter((issue) => issue.status === "open").length;
    const highPriorityCount = items.filter(
      (issue) => issue.priority === "high" || issue.priority === "critical",
    ).length;
    const commentCount = items.reduce(
      (count, issue) => count + issue.comments.length,
      0,
    );

    return [
      {
        label: "Visible issues",
        value: items.length,
        tone: "neutral",
      },
      {
        label: "Open now",
        value: openCount,
        tone: "status-open",
      },
      {
        label: "High priority",
        value: highPriorityCount,
        tone: "priority-critical",
      },
      {
        label: "Comments in view",
        value: commentCount,
        tone: "neutral",
      },
    ];
  }, [items]);

  return (
    <main className="issues-page">
      <section className="issues-hero issues-panel">
        <div className="issues-hero-copy">
          <p className="issues-kicker">Issue workspace</p>
          <h1 className="issues-title">Track work with more signal and less noise</h1>
          <p className="issues-subtitle">
            Review priority, scan recent updates, and jump straight from triage
            to action.
          </p>
        </div>
        <div className="issues-hero-actions">
          <Link to="/issues/create" className="issues-button">
            Create issue
          </Link>
        </div>
      </section>

      <section className="issues-overview" aria-label="Issue overview">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className={`issues-stat-card issues-stat-card--${stat.tone}`}
          >
            <span className="issues-stat-label">{stat.label}</span>
            <strong className="issues-stat-value">{stat.value}</strong>
          </article>
        ))}
      </section>

      <section className="issues-panel issues-panel--filters" role="search">
        <div className="issues-section-heading">
          <div>
            <p className="issues-kicker">Filters</p>
            <h2>Refine the board</h2>
          </div>
          <button
            type="button"
            className="issues-button issues-button--ghost"
            onClick={() => {
              setFilters({ status: "", priority: "", q: "" });
              setReloadKey((k) => k + 1);
            }}
          >
            Clear filters
          </button>
        </div>

        <div className="issues-toolbar-grid">
          <div className="issues-field">
            <label htmlFor="filter-status">Status</label>
            <select
              id="filter-status"
              className="issues-select"
              value={filters.status}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  status: e.target.value as IssueStatus | "",
                }))
              }
            >
              <option value="">All statuses</option>
              {ISSUE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>
          </div>

          <div className="issues-field">
            <label htmlFor="filter-priority">Priority</label>
            <select
              id="filter-priority"
              className="issues-select"
              value={filters.priority}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  priority: e.target.value as IssuePriority | "",
                }))
              }
            >
              <option value="">All priorities</option>
              {ISSUE_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {priorityLabel(p)}
                </option>
              ))}
            </select>
          </div>

          <div className="issues-field issues-field--grow">
            <label htmlFor="filter-q">Search</label>
            <input
              id="filter-q"
              className="issues-input issues-input--search"
              type="search"
              placeholder="Search by title"
              value={filters.q}
              onChange={(e) =>
                setFilters((f) => ({ ...f, q: e.target.value }))
              }
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="issues-alert" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="issues-button issues-button--ghost"
            onClick={retry}
          >
            Retry
          </button>
        </div>
      )}

      {loading && !error && (
        <div className="issues-info">Loading the latest issues...</div>
      )}

      {!loading && !error && items.length === 0 && (
        <section className="issues-empty issues-panel">
          <p className="issues-kicker">No matches</p>
          <h2>Nothing fits the current filters</h2>
          <p>
            Try broadening the search or create a fresh issue to kick work off.
          </p>
        </section>
      )}

      {!error && items.length > 0 && (
        <section className="issues-list" aria-label="Issue results">
          {items.map((issue) => (
            <article key={issue.id} className="issue-card">
              <div className="issue-card-main">
                <div className="issue-card-badges">
                  <span
                    className={`issues-badge issues-badge--status-${issue.status}`}
                  >
                    {statusLabel(issue.status)}
                  </span>
                  <span
                    className={`issues-badge issues-badge--priority-${issue.priority}`}
                  >
                    {priorityLabel(issue.priority)}
                  </span>
                  <span className="issues-badge issues-badge--muted">
                    #{issue.id}
                  </span>
                </div>

                <div className="issue-card-copy">
                  <Link to={`/issues/${issue.id}`} className="issue-card-title">
                    {issue.title}
                  </Link>
                  <p className="issue-card-description">
                    {describeIssue(issue.description)}
                  </p>
                </div>
              </div>

              <dl className="issue-card-facts">
                <div>
                  <dt>Updated</dt>
                  <dd>{formatDate(issue.updated_at)}</dd>
                </div>
                <div>
                  <dt>Comments</dt>
                  <dd>{issue.comments.length}</dd>
                </div>
                <div>
                  <dt>Owner</dt>
                  <dd>{issue.creator_name ?? issue.created_by}</dd>
                </div>
                <div>
                  <dt>Assignee</dt>
                  <dd>{issue.assignee_name ?? "Unassigned"}</dd>
                </div>
              </dl>

              <div className="issue-card-actions">
                <Link to={`/issues/${issue.id}`} className="issues-button">
                  Open
                </Link>
                <Link
                  to={`/issues/${issue.id}/edit`}
                  className="issues-button issues-button--ghost"
                >
                  Edit
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}

      {!error && items.length > 0 && (
        <div className="issues-pager issues-panel">
          <span className="issues-pager-range">
            Showing {offset + 1}-{offset + items.length}
          </span>
          <div className="issues-pager-actions">
            <button
              type="button"
              className="issues-button issues-button--ghost"
              onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
              disabled={offset === 0}
            >
              Previous
            </button>
            <button
              type="button"
              className="issues-button issues-button--ghost"
              onClick={() => setOffset((o) => o + PAGE_SIZE)}
              disabled={items.length < PAGE_SIZE}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </main>
  );
};

export default IssueList;
