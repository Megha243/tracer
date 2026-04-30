import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import * as commentsApi from "../api/comments";
import * as issuesApi from "../api/issues";
import type { Comment, Issue } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { priorityLabel, statusLabel } from "../utils/issueEnums";

const formatDateTime = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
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
    setLoading(true); setError(null);
    Promise.all([issuesApi.getIssue(issueId), commentsApi.listComments(issueId)])
      .then(([fetchedIssue, fetchedComments]) => { if (!cancelled) { setIssue(fetchedIssue); setComments(fetchedComments); } })
      .catch((err) => { if (!cancelled) setError(extractErrorMessage(err, "Failed to load issue.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [issueId, invalidId]);

  const timelineItems = useMemo(() => {
    if (!issue) return [];
    return [
      { label: "Created", value: formatDateTime(issue.created_at) },
      { label: "Updated", value: formatDateTime(issue.updated_at) },
      { label: "Reporter", value: issue.creator_name ?? issue.created_by },
      { label: "Assignee", value: issue.assignee_name ?? "Unassigned" },
      { label: "Comments", value: String(comments.length) },
    ];
  }, [comments.length, issue]);

  const onPostComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = commentBody.trim();
    if (!trimmed) { setCommentError("Comment cannot be empty."); return; }
    setCommentError(null); setPostingComment(true);
    try {
      const created = await commentsApi.createComment(issueId, { body: trimmed });
      setComments((prev) => [created, ...prev]);
      setCommentBody("");
    } catch (err) { setCommentError(extractErrorMessage(err, "Could not post comment.")); }
    finally { setPostingComment(false); }
  };

  const onDelete = async () => {
    if (!issue) return;
    if (!window.confirm(`Delete issue "${issue.title}"? This cannot be undone.`)) return;
    setDeleting(true);
    try { await issuesApi.deleteIssue(issue.id); navigate("/issues", { replace: true }); }
    catch (err) { setError(extractErrorMessage(err, "Could not delete issue.")); setDeleting(false); }
  };

  if (invalidId) {
    return (
      <div className="page">
        <div className="alert alert--error" role="alert">Invalid issue id.</div>
        <Link to="/issues" className="btn btn--ghost" style={{ marginTop: 12 }}>Back to issues</Link>
      </div>
    );
  }

  if (loading) {
    return <div className="page"><p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>Loading...</p></div>;
  }

  if (error || !issue) {
    return (
      <div className="page">
        <div className="alert alert--error" role="alert">{error ?? "Issue not found."}</div>
        <Link to="/issues" className="btn btn--ghost" style={{ marginTop: 12 }}>Back to issues</Link>
      </div>
    );
  }

  return (
    <div className="page">
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <Link to="/issues" className="btn btn--ghost btn--sm" style={{ marginBottom: 12 }}>&larr; Back to issues</Link>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
          <div>
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <span className={`badge badge--${issue.status}`}>{statusLabel(issue.status)}</span>
              <span className={`badge badge--${issue.priority}`}>{priorityLabel(issue.priority)}</span>
              <span style={{ fontSize: 11, color: "var(--c-text-muted)", fontFamily: "var(--font-mono)" }}>#{issue.id}</span>
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: "var(--c-text-strong)", margin: 0 }}>{issue.title}</h1>
          </div>
          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
            <Link to={`/issues/${issue.id}/edit`} className="btn btn--secondary btn--sm">Edit</Link>
            <button type="button" className="btn btn--danger btn--sm" onClick={() => void onDelete()} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </div>

      {/* Content grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 16 }}>
        {/* Main content */}
        <div>
          <div className="card card--padded" style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--c-text-strong)", marginBottom: 8 }}>Description</h3>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: "var(--c-text)", whiteSpace: "pre-wrap" }}>
              {issue.description?.trim() || "No description provided."}
            </p>
          </div>

          {/* Comments */}
          <div className="card card--padded">
            <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--c-text-strong)", marginBottom: 12 }}>Comments ({comments.length})</h3>

            {comments.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>No comments yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
                {comments.map((c) => (
                  <div key={c.id} className="comment">
                    <div className="comment__head">
                      <span className="comment__author">{c.author_name ?? c.author_id ?? "unknown"}</span>
                      <span className="comment__time">{formatDateTime(c.created_at)}</span>
                    </div>
                    <p className="comment__body">{c.body}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={onPostComment} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="field">
                <label className="field__label" htmlFor="new-comment">Add a comment</label>
                <textarea
                  id="new-comment"
                  className="textarea"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share progress, blockers, or next steps..."
                  disabled={postingComment}
                  rows={3}
                />
                {commentError && <span className="field__error">{commentError}</span>}
              </div>
              <div>
                <button type="submit" className="btn btn--primary btn--sm" disabled={postingComment}>
                  {postingComment ? "Posting..." : "Post comment"}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Sidebar */}
        <aside>
          <div className="card card--padded">
            <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--c-text-strong)", marginBottom: 10 }}>Details</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {timelineItems.map((item) => (
                <div key={item.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ color: "var(--c-text-muted)" }}>{item.label}</span>
                  <span style={{ color: "var(--c-text-strong)", fontWeight: 500 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card card--padded" style={{ marginTop: 12 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--c-text-strong)", marginBottom: 10 }}>Actions</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <Link to="/issues" className="btn btn--ghost btn--sm">Back to issues</Link>
              <Link to="/issues/create" className="btn btn--secondary btn--sm">New issue</Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default IssueDetail;
