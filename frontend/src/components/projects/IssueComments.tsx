import { useState, useEffect, useCallback } from "react";
import type { Comment } from "../../types/api";
import { useAuth } from "../../auth/useAuth";
import {
  listComments,
  createComment,
  updateComment,
  deleteComment,
} from "../../api/comments";

/* ----------------------------------------------------------------
   Types
   ---------------------------------------------------------------- */
type CommentNode = Comment & { replies: CommentNode[] };

type Props = {
  issueId: number;
  projectOwnerId?: string | null;
};

/* ----------------------------------------------------------------
   Helper: flat list -> tree
   ---------------------------------------------------------------- */
function buildTree(flat: Comment[]): CommentNode[] {
  const map = new Map<number, CommentNode>();
  const roots: CommentNode[] = [];

  for (const c of flat) {
    map.set(c.id, { ...c, replies: [] });
  }

  for (const node of map.values()) {
    if (node.parent_id != null) {
      const parent = map.get(node.parent_id);
      if (parent) {
        parent.replies.push(node);
        continue;
      }
    }
    roots.push(node);
  }

  return roots;
}

/* ----------------------------------------------------------------
   Relative time helper
   ---------------------------------------------------------------- */
function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/* ----------------------------------------------------------------
   Count all comments in a tree
   ---------------------------------------------------------------- */
function countComments(nodes: CommentNode[]): number {
  let total = 0;
  for (const n of nodes) {
    total += 1 + countComments(n.replies);
  }
  return total;
}

/* ----------------------------------------------------------------
   Single comment (recursive)
   ---------------------------------------------------------------- */
function CommentItem({
  comment,
  depth,
  issueId,
  currentUserId,
  projectOwnerId,
  onRefresh,
}: {
  comment: CommentNode;
  depth: number;
  issueId: number;
  currentUserId: string | null;
  projectOwnerId?: string | null;
  onRefresh: () => void;
}) {
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState("");
  const [editBody, setEditBody] = useState(comment.body);
  const [busy, setBusy] = useState(false);

  const canModify =
    currentUserId != null &&
    (currentUserId === String(comment.author_id) ||
      currentUserId === projectOwnerId);

  const handleReply = async () => {
    if (!body.trim()) return;
    setBusy(true);
    try {
      await createComment(issueId, { body: body.trim(), parent_id: comment.id });
      setBody("");
      setReplying(false);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = async () => {
    if (!editBody.trim()) return;
    setBusy(true);
    try {
      await updateComment(issueId, comment.id, { body: editBody.trim() });
      setEditing(false);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteComment(issueId, comment.id);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="cmt-item"
      style={{ marginLeft: depth > 0 ? Math.min(depth, 4) * 20 : 0 }}
    >
      <div className="cmt-bubble">
        {/* Header */}
        <div className="cmt-header">
          <span className="cmt-avatar">
            {(comment.author_name ?? "?")[0].toUpperCase()}
          </span>
          <span className="cmt-author">{comment.author_name ?? "Unknown"}</span>
          <span className="cmt-time">{timeAgo(comment.created_at)}</span>
          {comment.created_at !== comment.updated_at && (
            <span className="cmt-edited">(edited)</span>
          )}
        </div>

        {/* Body or edit form */}
        {editing ? (
          <div className="cmt-edit-form">
            <textarea
              className="proj-textarea cmt-textarea"
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              rows={3}
            />
            <div className="cmt-actions-row">
              <button
                type="button"
                className="proj-btn proj-btn--sm"
                disabled={busy || !editBody.trim()}
                onClick={() => void handleEdit()}
              >
                Save
              </button>
              <button
                type="button"
                className="proj-btn proj-btn--ghost proj-btn--sm"
                onClick={() => {
                  setEditing(false);
                  setEditBody(comment.body);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p className="cmt-body">{comment.body}</p>
        )}

        {/* Action buttons */}
        {!editing && (
          <div className="cmt-actions">
            <button
              type="button"
              className="cmt-action-btn"
              onClick={() => {
                setReplying(!replying);
                setBody("");
              }}
            >
              Reply
            </button>
            {canModify && (
              <>
                <button
                  type="button"
                  className="cmt-action-btn"
                  onClick={() => {
                    setEditing(true);
                    setEditBody(comment.body);
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="cmt-action-btn cmt-action-btn--danger"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Reply form */}
      {replying && (
        <div className="cmt-reply-form" style={{ marginLeft: 20 }}>
          <textarea
            className="proj-textarea cmt-textarea"
            placeholder="Write a reply..."
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            autoFocus
          />
          <div className="cmt-actions-row">
            <button
              type="button"
              className="proj-btn proj-btn--sm"
              disabled={busy || !body.trim()}
              onClick={() => void handleReply()}
            >
              Reply
            </button>
            <button
              type="button"
              className="proj-btn proj-btn--ghost proj-btn--sm"
              onClick={() => setReplying(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Nested replies */}
      {comment.replies.map((child) => (
        <CommentItem
          key={child.id}
          comment={child}
          depth={depth + 1}
          issueId={issueId}
          currentUserId={currentUserId}
          projectOwnerId={projectOwnerId}
          onRefresh={onRefresh}
        />
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------
   Main component
   ---------------------------------------------------------------- */
const IssueComments = ({ issueId, projectOwnerId }: Props) => {
  const { state: authState } = useAuth();
  const currentUserId =
    authState.status === "authenticated" ? authState.user.id : null;

  const [comments, setComments] = useState<CommentNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [newBody, setNewBody] = useState("");
  const [posting, setPosting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const flat = await listComments(issueId);
      setComments(buildTree(flat));
    } finally {
      setLoading(false);
    }
  }, [issueId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handlePost = async () => {
    if (!newBody.trim()) return;
    setPosting(true);
    try {
      await createComment(issueId, { body: newBody.trim() });
      setNewBody("");
      await refresh();
    } finally {
      setPosting(false);
    }
  };

  const total = countComments(comments);

  return (
    <div className="cmt-section">
      <h3 className="cmt-section-title">
        Comments{" "}
        <span className="cmt-count">{total}</span>
      </h3>

      {loading ? (
        <p className="cmt-loading">Loading comments...</p>
      ) : comments.length === 0 ? (
        <p className="cmt-empty">No comments yet. Be the first to comment.</p>
      ) : (
        <div className="cmt-list">
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              depth={0}
              issueId={issueId}
              currentUserId={currentUserId}
              projectOwnerId={projectOwnerId}
              onRefresh={() => void refresh()}
            />
          ))}
        </div>
      )}

      {/* New top-level comment */}
      <div className="cmt-new">
        <textarea
          className="proj-textarea cmt-textarea"
          placeholder="Add a comment..."
          rows={3}
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
        />
        <button
          type="button"
          className="proj-btn proj-btn--sm"
          disabled={posting || !newBody.trim()}
          onClick={() => void handlePost()}
        >
          {posting ? "Posting..." : "Comment"}
        </button>
      </div>
    </div>
  );
};

export default IssueComments;
