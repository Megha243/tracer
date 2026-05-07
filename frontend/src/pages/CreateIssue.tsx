import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useCreateIssue, useUsers } from "../hooks/useDataQueries";
import type { IssueCreateRequest, IssuePriority, IssueStatus } from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import { ISSUE_PRIORITIES, ISSUE_STATUSES, priorityLabel, statusLabel } from "../utils/issueEnums";
import { useToast } from "../components/toast";
import TagInput from "../components/TagInput";

type FieldErrors = Partial<Record<"title" | "description", string>>;

const CreateIssue = () => {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<IssueStatus>("open");
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [tags, setTags] = useState<string[]>([]);

  const { data: users = [] } = useUsers();
  const createMut = useCreateIssue();
  const { addToast } = useToast();

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmed = title.trim();
    if (!trimmed) next.title = "Title is required.";
    else if (trimmed.length > 200) next.title = "Title must be 200 characters or fewer.";
    if (!description.trim()) next.description = "Description is required.";
    return next;
  };

  const titleLength = title.trim().length;
  const highlights = useMemo(() => [
    { label: "Status", value: statusLabel(status) },
    { label: "Priority", value: priorityLabel(priority) },
    { label: "Title", value: `${titleLength}/200` },
  ], [priority, status, titleLength]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setFormError(null);
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    const payload: IssueCreateRequest = {
      title: title.trim(),
      description: description.trim() || "",
      status, priority,
      assignee_id: assigneeId || undefined,
      tags: tags.length > 0 ? tags : undefined,
    };

    try {
      const created = await createMut.mutateAsync(payload);
      addToast("success", "Issue created.");
      navigate(`/issues/${created.id}`, { replace: true });
    } catch (err) { setFormError(extractErrorMessage(err, "Could not create issue.")); }
  };

  return (
    <div className="page">
      <div className="page__header">
        <div className="page__header-left">
          <h1 className="page__title">Create Issue</h1>
          <p className="page__desc">Capture the problem clearly before it grows</p>
        </div>
        <Link to="/issues" className="btn btn--ghost">Back to issues</Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 240px", gap: 20 }}>
        {/* Form */}
        <div className="card card--padded">
          {formError && <div className="alert alert--error" style={{ marginBottom: 12 }}>{formError}</div>}

          <form style={{ display: "flex", flexDirection: "column", gap: 14 }} onSubmit={onSubmit} noValidate>
            <div className="field">
              <label className="field__label" htmlFor="new-title">Title</label>
              <input
                id="new-title" className="input" type="text" value={title}
                onChange={(e) => setTitle(e.target.value)} maxLength={200}
                aria-invalid={Boolean(errors.title)} disabled={createMut.isPending} required autoFocus
                placeholder="Brief, specific summary"
              />
              {errors.title ? (
                <span className="field__error">{errors.title}</span>
              ) : (
                <span className="field__hint">Keep it specific enough that someone can act without asking a follow-up.</span>
              )}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="new-description">Description</label>
              <textarea
                id="new-description" className="textarea" value={description}
                onChange={(e) => setDescription(e.target.value)} disabled={createMut.isPending}
                aria-invalid={Boolean(errors.description)} required
                placeholder="Describe the bug, expected behavior, or relevant context..."
              />
              {errors.description && <span className="field__error">{errors.description}</span>}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label className="field__label" htmlFor="new-status">Status</label>
                <select id="new-status" className="select" value={status} onChange={(e) => setStatus(e.target.value as IssueStatus)} disabled={createMut.isPending}>
                  {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="new-priority">Priority</label>
                <select id="new-priority" className="select" value={priority} onChange={(e) => setPriority(e.target.value as IssuePriority)} disabled={createMut.isPending}>
                  {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{priorityLabel(p)}</option>)}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="new-assignee">Assignee</label>
              <select id="new-assignee" className="select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} disabled={createMut.isPending}>
                <option value="">Unassigned</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.username} ({u.email})</option>)}
              </select>
              <span className="field__hint">Choose a team member to own this issue.</span>
            </div>

            <div className="field">
              <label className="field__label">Tags</label>
              <TagInput tags={tags} onChange={setTags} disabled={createMut.isPending} />
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <button type="submit" className="btn btn--primary btn--lg" disabled={createMut.isPending}>
                {createMut.isPending ? "Creating..." : "Create issue"}
              </button>
              <Link to="/issues" className="btn btn--secondary btn--lg">Cancel</Link>
            </div>
          </form>
        </div>

        {/* Sidebar summary */}
        <aside>
          <div className="card card--padded">
            <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--c-text-strong)", marginBottom: 10 }}>Summary</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {highlights.map((item) => (
                <div key={item.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                  <span style={{ color: "var(--c-text-muted)" }}>{item.label}</span>
                  <span style={{ color: "var(--c-text-strong)", fontWeight: 500 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default CreateIssue;
