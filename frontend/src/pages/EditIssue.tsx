import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { useIssue, useUpdateIssue, useUsers } from "../hooks/useDataQueries";
import { useProjectTags } from "../hooks/useProjectQueries";
import type { IssuePriority, IssueStatus, IssueUpdateRequest } from "../types/api";
import { extractErrorMessage, extractStatusTransitionError } from "../utils/errors";
import { ISSUE_PRIORITIES, ISSUE_STATUSES, priorityLabel, statusLabel } from "../utils/issueEnums";
import Spinner from "../components/Spinner";
import { useToast } from "../components/toast";
import TagSelector from "../components/TagSelector";
import TagInput from "../components/TagInput";

type FieldErrors = Partial<Record<"title", string>>;

type FormState = {
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee_id: string;
  tags: string[];
};

const diffPayload = (baseline: FormState, current: FormState): IssueUpdateRequest => {
  const diff: IssueUpdateRequest = {};
  if (baseline.title !== current.title) diff.title = current.title;
  if (baseline.description !== current.description) diff.description = current.description.trim() ? current.description : null;
  if (baseline.status !== current.status) diff.status = current.status;
  if (baseline.priority !== current.priority) diff.priority = current.priority;
  if (baseline.assignee_id !== current.assignee_id) diff.assignee_id = current.assignee_id || null;
  const tagsChanged = baseline.tags.length !== current.tags.length || baseline.tags.some((t, i) => t !== current.tags[i]);
  if (tagsChanged) diff.tags = current.tags;
  return diff;
};

const EditIssue = () => {
  const { id } = useParams<{ id: string }>();
  const issueId = Number(id);
  const navigate = useNavigate();
  const invalidId = !Number.isFinite(issueId);

  const { data: issueData, isLoading: loading, error: loadError } = useIssue(invalidId ? null : issueId);
  const { data: users = [] } = useUsers();
  const updateMut = useUpdateIssue();
  const { addToast } = useToast();
  const projectId = issueData?.project_id ?? null;
  const { data: projectTags = [] } = useProjectTags(projectId);

  const [baseline, setBaseline] = useState<FormState | null>(null);
  const [form, setForm] = useState<FormState | null>(null);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Reset form state when navigating to a different issue
  useEffect(() => { setBaseline(null); setForm(null); setErrors({}); setFormError(null); setStatusError(null); setInfo(null); }, [issueId]);

  // Populate form once issue loads (only on first load, not on refetch)
  useEffect(() => {
    if (!issueData || baseline !== null) return;
    const state: FormState = { title: issueData.title, description: issueData.description ?? "", status: issueData.status, priority: issueData.priority, assignee_id: issueData.assignee_id ?? "", tags: issueData.tags.map((t) => t.name) };
    setBaseline(state); setForm(state);
  }, [issueData, baseline]);

  const diff = useMemo(() => {
    if (!baseline || !form) return {} as IssueUpdateRequest;
    return diffPayload(baseline, form);
  }, [baseline, form]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!form) return next;
    const trimmed = form.title.trim();
    if (!trimmed) next.title = "Title is required.";
    else if (trimmed.length > 200) next.title = "Title must be 200 characters or fewer.";
    return next;
  };

  const titleLength = form?.title.trim().length ?? 0;
  const summaryItems = useMemo(() => [
    { label: "Changed fields", value: String(Object.keys(diff).length) },
    { label: "Status", value: form ? statusLabel(form.status) : "-" },
    { label: "Priority", value: form ? priorityLabel(form.priority) : "-" },
    { label: "Title", value: `${titleLength}/200` },
  ], [diff, form, titleLength]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !baseline) return;
    setFormError(null); setStatusError(null); setInfo(null);
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;
    if (Object.keys(diff).length === 0) { setInfo("No changes to save."); return; }

    try {
      const payload: IssueUpdateRequest = { ...diff, ...(diff.title !== undefined ? { title: diff.title?.trim() } : {}) };
      await updateMut.mutateAsync({ id: issueId, data: payload });
      addToast("success", "Issue updated.");
      navigate(`/issues/${issueId}`, { replace: true });
    } catch (err) {
      const transition = extractStatusTransitionError(err);
      if (transition) {
        setStatusError(`Cannot move from ${statusLabel(transition.from as IssueStatus)} to ${statusLabel(transition.to as IssueStatus)}. Allowed: ${transition.allowed.map((a) => statusLabel(a as IssueStatus)).join(", ")}.`);
      } else { setFormError(extractErrorMessage(err, "Could not save issue.")); }
    }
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
    return <div className="page"><Spinner label="Loading issue..." /></div>;
  }

  if (loadError || !form) {
    return (
      <div className="page">
        <div className="alert alert--error" role="alert">{loadError ? "Failed to load issue." : "Issue not found."}</div>
        <Link to="/issues" className="btn btn--ghost" style={{ marginTop: 12 }}>Back to issues</Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page__header">
        <div className="page__header-left">
          <h1 className="page__title">Edit Issue</h1>
          <p className="page__desc">Refine the details without losing momentum</p>
        </div>
        <Link to={`/issues/${issueId}`} className="btn btn--ghost">Back to details</Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 240px", gap: 20 }}>
        {/* Form */}
        <div className="card card--padded">
          {formError && <div className="alert alert--error" style={{ marginBottom: 12 }}>{formError}</div>}
          {info && <div className="alert alert--success" style={{ marginBottom: 12 }}>{info}</div>}

          <form style={{ display: "flex", flexDirection: "column", gap: 14 }} onSubmit={onSubmit} noValidate>
            <div className="field">
              <label className="field__label" htmlFor="edit-title">Title</label>
              <input
                id="edit-title" className="input" type="text"
                value={form.title} onChange={(e) => setForm((f) => (f ? { ...f, title: e.target.value } : f))}
                maxLength={200} aria-invalid={Boolean(errors.title)} disabled={updateMut.isPending} required
              />
              {errors.title ? <span className="field__error">{errors.title}</span> : <span className="field__hint">This title drives every list and detail view.</span>}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="edit-description">Description</label>
              <textarea
                id="edit-description" className="textarea"
                value={form.description} onChange={(e) => setForm((f) => (f ? { ...f, description: e.target.value } : f))}
                disabled={updateMut.isPending} placeholder="Add context, troubleshooting notes, or acceptance details..."
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div className="field">
                <label className="field__label" htmlFor="edit-status">Status</label>
                <select
                  id="edit-status" className="select" value={form.status}
                  onChange={(e) => setForm((f) => f ? { ...f, status: e.target.value as IssueStatus } : f)}
                  disabled={updateMut.isPending} aria-invalid={Boolean(statusError)}
                >
                  {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                </select>
                {statusError && <span className="field__error">{statusError}</span>}
              </div>
              <div className="field">
                <label className="field__label" htmlFor="edit-priority">Priority</label>
                <select
                  id="edit-priority" className="select" value={form.priority}
                  onChange={(e) => setForm((f) => f ? { ...f, priority: e.target.value as IssuePriority } : f)}
                  disabled={updateMut.isPending}
                >
                  {ISSUE_PRIORITIES.map((p) => <option key={p} value={p}>{priorityLabel(p)}</option>)}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="edit-assignee">Assignee</label>
              <select
                id="edit-assignee" className="select" value={form.assignee_id}
                onChange={(e) => setForm((f) => f ? { ...f, assignee_id: e.target.value } : f)}
                disabled={updateMut.isPending}
              >
                <option value="">Unassigned</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.username} ({u.email})</option>)}
              </select>
              <span className="field__hint">Reassign to a different team member if needed.</span>
            </div>

            <div className="field">
              <label className="field__label">Tags</label>
              {projectId != null ? (
                <TagSelector
                  availableTags={projectTags}
                  selected={form.tags}
                  onChange={(tags) => setForm((f) => f ? { ...f, tags } : f)}
                  disabled={updateMut.isPending}
                />
              ) : (
                <TagInput
                  tags={form.tags}
                  onChange={(tags) => setForm((f) => f ? { ...f, tags } : f)}
                  disabled={updateMut.isPending}
                />
              )}
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <button type="submit" className="btn btn--primary btn--lg" disabled={updateMut.isPending}>
                {updateMut.isPending ? "Saving..." : "Save changes"}
              </button>
              <Link to={`/issues/${issueId}`} className="btn btn--secondary btn--lg">Cancel</Link>
            </div>
          </form>
        </div>

        {/* Sidebar summary */}
        <aside>
          <div className="card card--padded">
            <h3 style={{ fontSize: 13, fontWeight: 600, color: "var(--c-text-strong)", marginBottom: 10 }}>Summary</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {summaryItems.map((item) => (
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

export default EditIssue;
