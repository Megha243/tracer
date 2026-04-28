import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import * as issuesApi from "../api/issues";
import * as usersApi from "../api/users";
import type {
  IssuePriority,
  IssueStatus,
  IssueUpdateRequest,
  User,
} from "../types/api";
import {
  extractErrorMessage,
  extractStatusTransitionError,
} from "../utils/errors";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  priorityLabel,
  statusLabel,
} from "../utils/issueEnums";
import "./issues.css";

type FieldErrors = Partial<Record<"title", string>>;

type FormState = {
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  assignee_id: string;
};

const diffPayload = (
  baseline: FormState,
  current: FormState,
): IssueUpdateRequest => {
  const diff: IssueUpdateRequest = {};
  if (baseline.title !== current.title) diff.title = current.title;
  if (baseline.description !== current.description) {
    diff.description = current.description.trim() ? current.description : null;
  }
  if (baseline.status !== current.status) diff.status = current.status;
  if (baseline.priority !== current.priority) diff.priority = current.priority;
  if (baseline.assignee_id !== current.assignee_id) {
    diff.assignee_id = current.assignee_id || null;
  }
  return diff;
};

const EditIssue = () => {
  const { id } = useParams<{ id: string }>();
  const issueId = Number(id);
  const navigate = useNavigate();

  const [baseline, setBaseline] = useState<FormState | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const invalidId = !Number.isFinite(issueId);

  useEffect(() => {
    usersApi.listUsers().then(setUsers).catch(() => {});
  }, []);

  useEffect(() => {
    if (invalidId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    issuesApi
      .getIssue(issueId)
      .then((issue) => {
        if (cancelled) return;
        const state: FormState = {
          title: issue.title,
          description: issue.description ?? "",
          status: issue.status,
          priority: issue.priority,
          assignee_id: issue.assignee_id ?? "",
        };
        setBaseline(state);
        setForm(state);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(extractErrorMessage(err, "Failed to load issue."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [issueId, invalidId]);

  const diff = useMemo(() => {
    if (!baseline || !form) return {} as IssueUpdateRequest;
    return diffPayload(baseline, form);
  }, [baseline, form]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!form) return next;
    const trimmed = form.title.trim();
    if (!trimmed) next.title = "Title is required.";
    else if (trimmed.length > 200) {
      next.title = "Title must be 200 characters or fewer.";
    }
    return next;
  };

  const titleLength = form?.title.trim().length ?? 0;

  const summaryItems = useMemo(
    () => [
      {
        label: "Changed fields",
        value: String(Object.keys(diff).length),
      },
      {
        label: "Status",
        value: form ? statusLabel(form.status) : "-",
      },
      {
        label: "Priority",
        value: form ? priorityLabel(form.priority) : "-",
      },
      {
        label: "Title length",
        value: `${titleLength}/200`,
      },
    ],
    [diff, form, titleLength],
  );

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !baseline) return;
    setFormError(null);
    setStatusError(null);
    setInfo(null);

    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    if (Object.keys(diff).length === 0) {
      setInfo("No changes to save.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: IssueUpdateRequest = {
        ...diff,
        ...(diff.title !== undefined ? { title: diff.title?.trim() } : {}),
      };
      await issuesApi.updateIssue(issueId, payload);
      navigate(`/issues/${issueId}`, { replace: true });
    } catch (err) {
      const transition = extractStatusTransitionError(err);
      if (transition) {
        setStatusError(
          `Cannot move from ${statusLabel(transition.from as IssueStatus)} to ${statusLabel(
            transition.to as IssueStatus,
          )}. Allowed: ${transition.allowed
            .map((a) => statusLabel(a as IssueStatus))
            .join(", ")}.`,
        );
      } else {
        setFormError(extractErrorMessage(err, "Could not save issue."));
      }
    } finally {
      setSubmitting(false);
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

  if (loadError || !form) {
    return (
      <main className="issues-page">
        <div className="issues-alert" role="alert">
          {loadError ?? "Issue not found."}
        </div>
        <Link to="/issues" className="issues-button issues-button--ghost">
          Back to issues
        </Link>
      </main>
    );
  }

  return (
    <main className="issues-page issues-page--form">
      <section className="issues-panel issues-form-layout">
        <aside className="issues-form-aside">
          <p className="issues-kicker">Edit issue</p>
          <h1 className="issues-title">Refine the details without losing momentum</h1>
          <p className="issues-subtitle">
            Tighten the title, update the current status, and keep the record in
            sync with the work happening on the ground.
          </p>

          <div className="issues-form-summary">
            {summaryItems.map((item) => (
              <div key={item.label} className="issues-form-summary-row">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>

          <Link
            to={`/issues/${issueId}`}
            className="issues-button issues-button--ghost"
          >
            Back to details
          </Link>
        </aside>

        <div className="issues-form-panel">
          {formError && (
            <div className="issues-alert" role="alert">
              {formError}
            </div>
          )}
          {info && <div className="issues-info">{info}</div>}

          <form className="issues-form" onSubmit={onSubmit} noValidate>
            <div className="issues-section-heading">
              <div>
                <p className="issues-kicker">Existing record</p>
                <h2>Issue details</h2>
              </div>
            </div>

            <div className="issues-field">
              <label htmlFor="edit-title">Title</label>
              <input
                id="edit-title"
                className="issues-input"
                type="text"
                value={form.title}
                onChange={(e) =>
                  setForm((f) => (f ? { ...f, title: e.target.value } : f))
                }
                maxLength={200}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "edit-title-error" : "edit-title-hint"}
                disabled={submitting}
                required
              />
              {errors.title ? (
                <span className="issues-field-error" id="edit-title-error">
                  {errors.title}
                </span>
              ) : (
                <span className="issues-field-hint" id="edit-title-hint">
                  Aim for clarity first. This title drives every list and detail
                  view across the app.
                </span>
              )}
            </div>

            <div className="issues-field">
              <label htmlFor="edit-description">Description</label>
              <textarea
                id="edit-description"
                className="issues-textarea"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => (f ? { ...f, description: e.target.value } : f))
                }
                disabled={submitting}
                placeholder="Add the latest context, troubleshooting notes, or acceptance details..."
              />
            </div>

            <div className="issues-form-row">
              <div className="issues-field">
                <label htmlFor="edit-status">Status</label>
                <select
                  id="edit-status"
                  className="issues-select"
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) =>
                      f ? { ...f, status: e.target.value as IssueStatus } : f,
                    )
                  }
                  disabled={submitting}
                  aria-invalid={Boolean(statusError)}
                  aria-describedby={statusError ? "edit-status-error" : undefined}
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
                {statusError && (
                  <span className="issues-field-error" id="edit-status-error">
                    {statusError}
                  </span>
                )}
              </div>

              <div className="issues-field">
                <label htmlFor="edit-priority">Priority</label>
                <select
                  id="edit-priority"
                  className="issues-select"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((f) =>
                      f ? { ...f, priority: e.target.value as IssuePriority } : f,
                    )
                  }
                  disabled={submitting}
                >
                  {ISSUE_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {priorityLabel(p)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="issues-field">
              <label htmlFor="edit-assignee">Assignee</label>
              <select
                id="edit-assignee"
                className="issues-select"
                value={form.assignee_id}
                onChange={(e) =>
                  setForm((f) =>
                    f ? { ...f, assignee_id: e.target.value } : f,
                  )
                }
                disabled={submitting}
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username} ({u.email})
                  </option>
                ))}
              </select>
              <span className="issues-field-hint">
                Reassign to a different team member if needed.
              </span>
            </div>

            <div className="issues-form-actions">
              <button
                type="submit"
                className="issues-button"
                disabled={submitting}
              >
                {submitting ? "Saving..." : "Save changes"}
              </button>
              <Link
                to={`/issues/${issueId}`}
                className="issues-button issues-button--ghost"
                aria-disabled={submitting}
              >
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
};

export default EditIssue;
