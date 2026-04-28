import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import * as issuesApi from "../api/issues";
import * as usersApi from "../api/users";
import type {
  IssueCreateRequest,
  IssuePriority,
  IssueStatus,
  User,
} from "../types/api";
import { extractErrorMessage } from "../utils/errors";
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
  priorityLabel,
  statusLabel,
} from "../utils/issueEnums";
import "./issues.css";

type FieldErrors = Partial<Record<"title", string>>;

const CreateIssue = () => {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<IssueStatus>("open");
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [users, setUsers] = useState<User[]>([]);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    usersApi.listUsers().then(setUsers).catch(() => {});
  }, []);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmed = title.trim();
    if (!trimmed) next.title = "Title is required.";
    else if (trimmed.length > 200) {
      next.title = "Title must be 200 characters or fewer.";
    }
    return next;
  };

  const titleLength = title.trim().length;

  const highlights = useMemo(
    () => [
      { label: "Status", value: statusLabel(status) },
      { label: "Priority", value: priorityLabel(priority) },
      { label: "Title length", value: `${titleLength}/200` },
    ],
    [priority, status, titleLength],
  );

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    const payload: IssueCreateRequest = {
      title: title.trim(),
      description: description.trim() ? description : null,
      status,
      priority,
      assignee_id: assigneeId || null,
    };

    setSubmitting(true);
    try {
      const created = await issuesApi.createIssue(payload);
      navigate(`/issues/${created.id}`, { replace: true });
    } catch (err) {
      setFormError(extractErrorMessage(err, "Could not create issue."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="issues-page issues-page--form">
      <section className="issues-panel issues-form-layout">
        <aside className="issues-form-aside">
          <p className="issues-kicker">Create issue</p>
          <h1 className="issues-title">Capture the problem clearly before it grows</h1>
          <p className="issues-subtitle">
            Give your team a crisp title, a useful description, and the right
            priority from the start.
          </p>

          <div className="issues-form-summary">
            {highlights.map((item) => (
              <div key={item.label} className="issues-form-summary-row">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>

          <Link to="/issues" className="issues-button issues-button--ghost">
            Back to issues
          </Link>
        </aside>

        <div className="issues-form-panel">
          {formError && (
            <div className="issues-alert" role="alert">
              {formError}
            </div>
          )}

          <form className="issues-form" onSubmit={onSubmit} noValidate>
            <div className="issues-section-heading">
              <div>
                <p className="issues-kicker">New record</p>
                <h2>Issue details</h2>
              </div>
            </div>

            <div className="issues-field">
              <label htmlFor="new-title">Title</label>
              <input
                id="new-title"
                className="issues-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "new-title-error" : "new-title-hint"}
                disabled={submitting}
                required
                autoFocus
              />
              {errors.title ? (
                <span className="issues-field-error" id="new-title-error">
                  {errors.title}
                </span>
              ) : (
                <span className="issues-field-hint" id="new-title-hint">
                  Keep it specific enough that someone can act without asking a
                  follow-up.
                </span>
              )}
            </div>

            <div className="issues-field">
              <label htmlFor="new-description">Description</label>
              <textarea
                id="new-description"
                className="issues-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                placeholder="Describe the bug, expected behavior, or relevant context..."
              />
            </div>

            <div className="issues-form-row">
              <div className="issues-field">
                <label htmlFor="new-status">Status</label>
                <select
                  id="new-status"
                  className="issues-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as IssueStatus)}
                  disabled={submitting}
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="issues-field">
                <label htmlFor="new-priority">Priority</label>
                <select
                  id="new-priority"
                  className="issues-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as IssuePriority)}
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
              <label htmlFor="new-assignee">Assignee</label>
              <select
                id="new-assignee"
                className="issues-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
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
                Choose a team member to own this issue.
              </span>
            </div>

            <div className="issues-form-actions">
              <button
                type="submit"
                className="issues-button"
                disabled={submitting}
              >
                {submitting ? "Creating..." : "Create issue"}
              </button>
              <Link
                to="/issues"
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

export default CreateIssue;
