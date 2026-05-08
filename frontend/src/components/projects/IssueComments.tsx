import { useState, useMemo, memo } from "react";
import type { Comment } from "../../types/api";
import { useAuth } from "../../auth/useAuth";
import { useComments, useCreateComment, useUpdateComment, useDeleteComment } from "../../hooks/useDataQueries";
import { CommentSkeleton } from "../Skeleton";
import ConfirmDialog from "../ConfirmDialog";
import { useToast } from "../toast";

type CommentNode = Comment & { replies: CommentNode[] };
type Props = { issueId: number; projectOwnerId?: string | null };

function buildTree(flat: Comment[]): CommentNode[] {
  const map = new Map<number, CommentNode>();
  const roots: CommentNode[] = [];
  for (const c of flat) map.set(c.id, { ...c, replies: [] });
  for (const node of map.values()) {
    if (node.parent_id != null) {
      const parent = map.get(node.parent_id);
      if (parent) { parent.replies.push(node); continue; }
    }
    roots.push(node);
  }
  return roots;
}

function timeAgo(iso: string): string {
  // Ensure UTC interpretation: append 'Z' if no timezone offset present
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : iso + "Z";
  const mins = Math.floor((Date.now() - new Date(normalized).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function countAll(nodes: CommentNode[]): number {
  let t = 0;
  for (const n of nodes) t += 1 + countAll(n.replies);
  return t;
}

const CommentItem = memo(({ comment, depth, issueId, currentUserId, projectOwnerId }: {
  comment: CommentNode; depth: number; issueId: number; currentUserId: string | null; projectOwnerId?: string | null;
}) => {
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState("");
  const [editBody, setEditBody] = useState(comment.body);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const { addToast } = useToast();

  const createMut = useCreateComment(issueId);
  const updateMut = useUpdateComment(issueId);
  const deleteMut = useDeleteComment(issueId);

  const canModify = currentUserId != null && (currentUserId === String(comment.author_id) || currentUserId === projectOwnerId);
  const busy = createMut.isPending || updateMut.isPending || deleteMut.isPending;

  const handleReply = async () => {
    if (!body.trim()) return;
    await createMut.mutateAsync({ body: body.trim(), parent_id: comment.id });
    setBody(""); setReplying(false);
    addToast("success", "Reply posted.");
  };

  const handleEdit = async () => {
    if (!editBody.trim()) return;
    await updateMut.mutateAsync({ commentId: comment.id, data: { body: editBody.trim() } });
    setEditing(false);
    addToast("success", "Comment updated.");
  };

  const handleDelete = () => {
    deleteMut.mutate(comment.id, { onSuccess: () => addToast("success", "Comment deleted.") });
    setConfirmDeleteOpen(false);
  };

  return (
    <div className={`comment-thread${depth > 0 ? " comment-thread--nested" : ""}`} style={{ "--depth": depth } as React.CSSProperties}>
      <div className="comment">
        <div className="comment__head">
          <span className="comment__avatar">{(comment.author_name ?? "?")[0].toUpperCase()}</span>
          <span className="comment__author">{comment.author_name ?? "Unknown"}</span>
          <span className="comment__time">{timeAgo(comment.created_at)}</span>
          {comment.created_at !== comment.updated_at && <span className="comment__edited">(edited)</span>}
        </div>

        {editing ? (
          <div style={{ marginTop: 6 }}>
            <textarea className="textarea" value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={2} style={{ minHeight: 50 }} />
            <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
              <button type="button" className="btn btn--primary btn--sm" disabled={busy || !editBody.trim()} onClick={() => void handleEdit()}>Save</button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setEditing(false); setEditBody(comment.body); }}>Cancel</button>
            </div>
          </div>
        ) : (
          <p className="comment__body">{comment.body}</p>
        )}

        {!editing && (
          <div className="comment__actions">
            <button type="button" className="comment__action-btn" onClick={() => { setReplying(!replying); setBody(""); }}>Reply</button>
            {canModify && (
              <>
                <button type="button" className="comment__action-btn" onClick={() => { setEditing(true); setEditBody(comment.body); }}>Edit</button>
                <button type="button" className="comment__action-btn comment__action-btn--danger" disabled={busy} onClick={() => setConfirmDeleteOpen(true)}>Delete</button>
              </>
            )}
          </div>
        )}
      </div>

      {replying && (
        <div className="comment-thread__reply-form">
          <textarea className="textarea" placeholder="Write a reply..." rows={2} value={body} onChange={(e) => setBody(e.target.value)} autoFocus style={{ minHeight: 50 }} />
          <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
            <button type="button" className="btn btn--primary btn--sm" disabled={busy || !body.trim()} onClick={() => void handleReply()}>Reply</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setReplying(false)}>Cancel</button>
          </div>
        </div>
      )}

      {comment.replies.map((child) => (
        <CommentItem key={child.id} comment={child} depth={depth + 1} issueId={issueId} currentUserId={currentUserId} projectOwnerId={projectOwnerId} />
      ))}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Comment"
        message="Are you sure you want to delete this comment? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
});

const IssueComments = ({ issueId, projectOwnerId }: Props) => {
  const { state: authState } = useAuth();
  const currentUserId = authState.status === "authenticated" ? authState.user.id : null;

  const { data: rawComments = [], isLoading: loading } = useComments(issueId);
  const createMut = useCreateComment(issueId);

  const [newBody, setNewBody] = useState("");

  const tree = useMemo(() => buildTree(rawComments), [rawComments]);

  const handlePost = async () => {
    if (!newBody.trim()) return;
    await createMut.mutateAsync({ body: newBody.trim() });
    setNewBody("");
  };

  return (
    <div className="comments">
      <h3 className="comments__title">
        Comments <span className="comments__count">{countAll(tree)}</span>
      </h3>

      {loading ? (
        <CommentSkeleton count={3} />
      ) : tree.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>No comments yet.</p>
      ) : (
        <div className="comments__list">
          {tree.map((c) => (
            <CommentItem key={c.id} comment={c} depth={0} issueId={issueId} currentUserId={currentUserId} projectOwnerId={projectOwnerId} />
          ))}
        </div>
      )}

      <div className="comments__form">
        <textarea className="textarea" placeholder="Add a comment..." rows={3} value={newBody} onChange={(e) => setNewBody(e.target.value)} style={{ minHeight: 60 }} />
        <button type="button" className="btn btn--primary btn--sm" disabled={createMut.isPending || !newBody.trim()} onClick={() => void handlePost()}>
          {createMut.isPending ? "Posting..." : "Comment"}
        </button>
      </div>
    </div>
  );
};

export default IssueComments;
