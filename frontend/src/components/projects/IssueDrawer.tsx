import { useState, useEffect, useRef } from "react";
import type { Issue, IssueStatus, IssuePriority } from "../../types/api";
import type { ProjectMember } from "../../types/project";
import { extractErrorMessage } from "../../utils/errors";
import TagSelector from "../TagSelector";
import { useProjectTags } from "../../hooks/useProjectQueries";

type Props = {
  issue: Issue | null;
  projectId: number;
  members: ProjectMember[];
  onClose: () => void;
  onSubmit: (data: { title?: string; description?: string; status?: IssueStatus; priority?: IssuePriority; assignee_id?: string; tags?: string[] }) => Promise<void>;
  onDelete?: () => void;
};

const IssueDrawer = ({ issue, projectId, members, onClose, onSubmit, onDelete }: Props) => {
  const [title, setTitle] = useState(issue?.title ?? "");
  const [description, setDescription] = useState(issue?.description ?? "");
  const [status, setStatus] = useState<IssueStatus>(issue?.status ?? "open");
  const [priority, setPriority] = useState<IssuePriority>(issue?.priority ?? "medium");
  const [assigneeId, setAssigneeId] = useState(issue?.assignee_id ?? "");
  const [tags, setTags] = useState<string[]>(issue?.tags?.map((t) => t.name) ?? []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const { data: projectTags = [] } = useProjectTags(projectId);

  // Sync state when issue prop changes (e.g. switching from create to edit or different issue)
  useEffect(() => {
    setTitle(issue?.title ?? "");
    setDescription(issue?.description ?? "");
    setStatus(issue?.status ?? "open");
    setPriority(issue?.priority ?? "medium");
    setAssigneeId(issue?.assignee_id ?? "");
    setTags(issue?.tags?.map((t) => t.name) ?? []);
    setError(null);
  }, [issue]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async () => {
    if (!title.trim()) { setError("Title is required."); return; }
    if (!issue && !description.trim()) { setError("Description is required."); return; }
    setSubmitting(true); setError(null);
    try {
      await onSubmit({ title: title.trim(), description: description.trim() || undefined, status, priority, assignee_id: assigneeId || undefined, tags: tags.length > 0 ? tags : undefined });
    } catch (err) { setError(extractErrorMessage(err, "Failed to save issue.")); }
    finally { setSubmitting(false); }
  };

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} role="presentation" />
      <div className="drawer" ref={drawerRef}>
        <div className="drawer__header">
          <h2>{issue ? "Edit Issue" : "New Issue"}</h2>
          <button type="button" className="drawer__close" onClick={onClose} aria-label="Close">&times;</button>
        </div>

        <div className="drawer__body">
          {error && <div className="alert alert--error" role="alert">{error}</div>}

          <div className="field">
            <label className="field__label" htmlFor="drawer-title">Title</label>
            <input id="drawer-title" className="input" type="text" placeholder="Issue title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="drawer-desc">Description</label>
            <textarea id="drawer-desc" className="textarea" rows={4} placeholder="Describe the issue..." value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className="field">
              <label className="field__label" htmlFor="drawer-status">Status</label>
              <select id="drawer-status" className="select" value={status} onChange={(e) => setStatus(e.target.value as IssueStatus)}>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="drawer-priority">Priority</label>
              <select id="drawer-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value as IssuePriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="drawer-assignee">Assignee</label>
            <select id="drawer-assignee" className="select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.username ?? m.user_id}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="field__label">Tags</label>
            <TagSelector
              availableTags={projectTags}
              selected={tags}
              onChange={setTags}
              disabled={submitting}
            />
          </div>
        </div>

        <div className="drawer__footer">
          {onDelete && issue && <button type="button" className="btn btn--danger" onClick={onDelete}>Delete</button>}
          <div className="drawer__footer-right">
            <button type="button" className="btn btn--secondary" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="button" className="btn btn--primary" disabled={submitting} onClick={() => void handleSubmit()}>
              {submitting ? "Saving..." : issue ? "Update" : "Create"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default IssueDrawer;
