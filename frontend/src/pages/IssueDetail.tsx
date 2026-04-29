import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import * as commentsApi from "../api/comments";
import * as issuesApi from "../api/issues";
import type { Comment, Issue } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { priorityLabel, statusLabel } from "../utils/issueEnums";
import "./issues.css";

const formatDateTime = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const IssueDetail = () => {
  const { id } = useParams<{ id: string }>();
  const issueId = Number(id);
  const navigate = useNavigate();

  const [issue, setIssue] = useState<Issue | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commentBody, setCommentBody] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [postingComment, setPostingComment] = useState(false);

  const [deleting, setDeleting] = useState(false);

  const invalidId = !Number.isFinite(issueId);

  useEffect(() => {
    if (invalidId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      issuesApi.getIssue(issueId),
      commentsApi.listComments(issueId),
    ])
      .then(([fetchedIssue, fetchedComments]) => {
        if (cancelled) return;
        setIssue(fetchedIssue);
        setComments(fetchedComments);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractErrorMessage(err, "Failed to load issue."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [issueId, invalidId]);

  const timelineItems = useMemo(() => {
    if (!issue) return [];

    return [
      { label: "Created", value: formatDateTime(issue.created_at) },
      { label: "Last updated", value: formatDateTime(issue.updated_at) },
      { label: "Reporter", value: issue.creator_name ?? issue.created_by },
      { label: "Assignee", value: issue.assignee_name ?? "Unassigned" },
      { label: "Comments", value: String(comments.length) },
    ];
  }, [comments.length, issue]);

  const onPostComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = commentBody.trim();
    if (!trimmed) {
      setCommentError("Comment cannot be empty.");
      return;
    }
    setCommentError(null);
    setPostingComment(true);
    try {
      const created = await commentsApi.createComment(issueId, {
        body: trimmed,
      });
      setComments((prev) => [created, ...prev]);
      setCommentBody("");
    } catch (err) {
      setCommentError(extractErrorMessage(err, "Could not post comment."));
    } finally {
      setPostingComment(false);
    }
  };

  const onDelete = async () => {
    if (!issue) return;
    const confirmed = window.confirm(
      `Delete issue "${issue.title}"? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await issuesApi.deleteIssue(issue.id);
      navigate("/issues", { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Could not delete issue."));
      setDeleting(false);
    }
  };

  if (invalidId) {
    return (
      <main className="issues-page">
        <div className="issues-alert" role="alert">
          Invalid issue id.
        </div>
        <Link to="/issues" className="issues-button issues-button--ghost">
          Back to issues
        </Link>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="issues-page">
        <div className="issues-info">Loading...</div>
      </main>
    );
  }

  if (error || !issue) {
    return (
      <main className="issues-page">
        <div className="issues-alert" role="alert">
          {error ?? "Issue not found."}
        </div>
        <Link to="/issues" className="issues-button issues-button--ghost">
          Back to issues
        </Link>
      </main>
    );
  }

  return (
    <main className="issues-page">
      <section className="issues-panel issues-detail-shell">
        <div className="issues-detail-hero">
          <div className="issues-detail-copy">
            <p className="issues-kicker">Issue detail</p>
            <h1 className="issues-title issues-title--detail">{issue.title}</h1>
            <p className="issues-subtitle">
              Keep the team aligned with a live record of status, priority, and
              the latest discussion.
            </p>
            <div className="issues-detail-meta issues-detail-meta--hero">
              <span className={`issues-badge issues-badge--status-${issue.status}`}>
                {statusLabel(issue.status)}
              </span>
              <span
                className={`issues-badge issues-badge--priority-${issue.priority}`}
              >
                {priorityLabel(issue.priority)}
              </span>
              <span className="issues-badge issues-badge--muted">#{issue.id}</span>
            </div>
          </div>

          <div className="issues-detail-actions">
            <Link
              to={`/issues/${issue.id}/edit`}
              className="issues-button issues-button--ghost"
            >
              Edit
            </Link>
            <button
              type="button"
              className="issues-button issues-button--danger"
              onClick={onDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>

        <div className="issues-detail-grid">
          <section className="issues-detail-content">
            <div className="issues-section-heading">
              <div>
                <p className="issues-kicker">Description</p>
                <h2>Context</h2>
              </div>
            </div>
            <div className="issues-detail-body">
              {issue.description?.trim()
                ? issue.description
                : "No description provided."}
            </div>
          </section>

          <aside className="issues-detail-sidebar">
            <section className="issues-detail-card">
              <div className="issues-section-heading">
                <div>
                  <p className="issues-kicker">Snapshot</p>
                  <h2>Timeline</h2>
                </div>
              </div>
              <dl className="issues-detail-facts">
                {timelineItems.map((item) => (
                  <div key={item.label} className="issues-detail-fact">
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="issues-detail-card">
              <div className="issues-section-heading">
                <div>
                  <p className="issues-kicker">Navigation</p>
                  <h2>Quick actions</h2>
                </div>
              </div>
              <div className="issues-stack-actions">
                <Link to="/issues" className="issues-button issues-button--ghost">
                  Back to issues
                </Link>
                <Link to="/issues/create" className="issues-button">
                  New issue
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </section>

      <section className="issues-panel issues-comments-panel" aria-labelledby="comments-title">
        <div className="issues-section-heading">
          <div>
            <p className="issues-kicker">Discussion</p>
            <h2 id="comments-title">Comments ({comments.length})</h2>
          </div>
        </div>

        {comments.length === 0 ? (
          <div className="issues-empty issues-empty--compact">No comments yet.</div>
        ) : (
          <div className="issues-comment-list">
            {comments.map((c) => (
              <article key={c.id} className="issues-comment">
                <div className="issues-comment-meta">
                  <span>{c.author_id ?? "unknown"}</span>
                  <span>{formatDateTime(c.created_at)}</span>
                </div>
                <div className="issues-comment-body">{c.body}</div>
              </article>
            ))}
          </div>
        )}

        <form className="issues-comment-form" onSubmit={onPostComment}>
          <div className="issues-section-heading">
            <div>
              <p className="issues-kicker">Reply</p>
              <h2>Add a comment</h2>
            </div>
          </div>
          <div className="issues-field">
            <label htmlFor="new-comment">Add a comment</label>
            <textarea
              id="new-comment"
              className="issues-textarea"
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Share progress, blockers, or the next step..."
              disabled={postingComment}
            />
          </div>
          {commentError && (
            <span className="issues-field-error">{commentError}</span>
          )}
          <div>
            <button
              type="submit"
              className="issues-button"
              disabled={postingComment}
            >
              {postingComment ? "Posting..." : "Post comment"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};

export default IssueDetail;
