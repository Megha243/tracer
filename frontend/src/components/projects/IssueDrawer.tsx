import { useState, useEffect, useRef } from "react";
import type { Issue, IssueStatus, IssuePriority } from "../../types/api";
import type { ProjectMember } from "../../types/project";
import IssueComments from "./IssueComments";

type Props = {
  issue: Issue | null; // null = create mode
  members: ProjectMember[];
  projectOwnerId?: string | null;
  onClose: () => void;
  onSubmit: (data: {
    title?: string;
    description?: string;
    status?: IssueStatus;
    priority?: IssuePriority;
    assignee_id?: string;
  }) => Promise<void>;
  onDelete?: () => void;
};

const IssueDrawer = ({ issue, members, projectOwnerId, onClose, onSubmit, onDelete }: Props) => {
  const [title, setTitle] = useState(issue?.title ?? "");
  const [description, setDescription] = useState(issue?.description ?? "");
  const [status, setStatus] = useState<"open" | "in_progress" | "closed">(issue?.status ?? "open");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "critical">(issue?.priority ?? "medium");
  const [assigneeId, setAssigneeId] = useState(issue?.assignee_id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (!issue && !description.trim()) {
      setError("Description is required.");
      return;
    }
    if (!issue && !assigneeId) {
      setError("Assignee is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        assignee_id: assigneeId || undefined,
      });
    } catch {
      setError("Failed to save issue.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="proj-drawer-overlay" onClick={onClose} onKeyDown={() => {}} role="presentation" />
      <div className="proj-drawer" ref={drawerRef}>
        <div className="proj-drawer-header">
          <h2 className="proj-drawer-title">{issue ? "Edit Issue" : "New Issue"}</h2>
          <button
            type="button"
            className="proj-drawer-close"
            onClick={onClose}
            onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
            aria-label="Close drawer"
          >
            &times;
          </button>
        </div>

        <div className="proj-drawer-body">
          {error && (
            <div className="proj-alert" role="alert" style={{ marginBottom: 12 }}>
              <span>{error}</span>
            </div>
          )}

          <div className="proj-field">
            <label className="proj-label" htmlFor="issue-title">Title</label>
            <input
              id="issue-title"
              className="proj-input"
              type="text"
              placeholder="Issue title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="proj-field">
            <label className="proj-label" htmlFor="issue-desc">Description</label>
            <textarea
              id="issue-desc"
              className="proj-textarea"
              rows={4}
              placeholder="Describe the issue..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div className="proj-field">
              <label className="proj-label" htmlFor="issue-status">Status</label>
              <select
                id="issue-status"
                className="proj-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div className="proj-field">
              <label className="proj-label" htmlFor="issue-priority">Priority</label>
              <select
                id="issue-priority"
                className="proj-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="proj-field">
            <label className="proj-label" htmlFor="issue-assignee">Assignee</label>
            <select
              id="issue-assignee"
              className="proj-select"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.username ?? m.user_id}
                </option>
              ))}
            </select>
          </div>

          {/* Comments section — only in edit mode (existing issue) */}
          {issue && (
            <IssueComments
              issueId={issue.id}
              projectOwnerId={projectOwnerId}
            />
          )}
        </div>

        <div className="proj-drawer-footer">
          {onDelete && issue && (
            <button
              type="button"
              className="proj-btn proj-btn--danger"
              onClick={onDelete}
            >
              Delete
            </button>
          )}
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button
              type="button"
              className="proj-btn proj-btn--ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="proj-btn"
              disabled={submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting ? "Saving..." : issue ? "Update" : "Create"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default IssueDrawer;
