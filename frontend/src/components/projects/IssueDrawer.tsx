import { useState, useEffect } from "react";
import type { ProjectIssue, ProjectMember } from "../../types/project";

type Props = {
  issue: ProjectIssue | null; // null = create mode
  members: ProjectMember[];
  onClose: () => void;
  onSubmit: (data: {
    title?: string;
    description?: string;
    status?: string;
    priority?: string;
    assignee_id?: string;
  }) => Promise<void>;
  onDelete?: () => void | Promise<void>;
};

const IssueDrawer = ({ issue, members, onClose, onSubmit, onDelete }: Props) => {
  const isEdit = issue !== null;
  const [title, setTitle] = useState(issue?.title ?? "");
  const [description, setDescription] = useState(issue?.description ?? "");
  const [status, setStatus] = useState<"open" | "in_progress" | "closed">(issue?.status ?? "open");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "critical">(issue?.priority ?? "medium");
  const [assigneeId, setAssigneeId] = useState(issue?.assignee_id ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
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
      <div
        className="proj-drawer-overlay"
        onClick={onClose}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
        role="button"
        tabIndex={-1}
        aria-label="Close drawer"
      />
      <aside className="proj-drawer" role="dialog" aria-label={isEdit ? "Edit issue" : "Create issue"}>
        <div className="proj-drawer-header">
          <h2>{isEdit ? "Edit Issue" : "Create Issue"}</h2>
          <button
            type="button"
            className="proj-drawer-close"
            onClick={onClose}
            aria-label="Close"
          >
            x
          </button>
        </div>

        <form className="proj-drawer-body" onSubmit={(e) => void handleSubmit(e)}>
          {error && (
            <div className="proj-alert" role="alert" style={{ marginBottom: 12 }}>
              <span>{error}</span>
            </div>
          )}

          <div className="proj-form" style={{ gap: 14 }}>
            <div className="proj-field">
              <label htmlFor="drawer-title">Title *</label>
              <input
                id="drawer-title"
                className="proj-input"
                type="text"
                placeholder="Issue title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="proj-field">
              <label htmlFor="drawer-desc">Description</label>
              <textarea
                id="drawer-desc"
                className="proj-textarea"
                placeholder="Describe the issue..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ minHeight: 90 }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="proj-field">
                <label htmlFor="drawer-status">Status</label>
                <select
                  id="drawer-status"
                  className="proj-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "open" | "in_progress" | "closed")}
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              <div className="proj-field">
                <label htmlFor="drawer-priority">Priority</label>
                <select
                  id="drawer-priority"
                  className="proj-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "low" | "medium" | "high" | "critical")}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <div className="proj-field">
              <label htmlFor="drawer-assignee">Assignee</label>
              <select
                id="drawer-assignee"
                className="proj-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.username} ({m.email})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>

        <div className="proj-drawer-footer">
          {isEdit && onDelete && (
            <button
              type="button"
              className="proj-btn proj-btn--danger"
              onClick={() => void onDelete()}
              style={{ marginRight: "auto" }}
            >
              Delete Issue
            </button>
          )}
          <button
            type="button"
            className="proj-btn proj-btn--ghost"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="proj-btn"
            disabled={!title.trim() || submitting}
            onClick={(e) => void handleSubmit(e as unknown as React.FormEvent)}
          >
            {submitting ? "Saving..." : isEdit ? "Update Issue" : "Create Issue"}
          </button>
        </div>
      </aside>
    </>
  );
};

export default IssueDrawer;
