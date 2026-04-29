import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { createProject } from "../api/projects";
import "./projects.css";

const CreateProject = () => {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [emails, setEmails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Project title is required.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const memberEmails = emails
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const project = await createProject({
        title: title.trim(),
        description: description.trim() || undefined,
        member_emails: memberEmails.length > 0 ? memberEmails : undefined,
      });
      navigate(`/projects/${project.id}`);
    } catch {
      setError("Failed to create project.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="proj-page">
      <section className="proj-hero proj-panel">
        <div className="proj-hero-copy">
          <p className="proj-kicker">New</p>
          <h1 className="proj-title">Create Project</h1>
        </div>
      </section>

      <section className="proj-panel" style={{ maxWidth: 600 }}>
        {error && (
          <div className="proj-alert" role="alert" style={{ marginBottom: 16 }}>
            <span>{error}</span>
          </div>
        )}

        <form className="proj-form" onSubmit={onSubmit}>
          <div className="proj-field">
            <label className="proj-label" htmlFor="proj-title">
              Title
            </label>
            <input
              id="proj-title"
              className="proj-input"
              type="text"
              placeholder="My Awesome Project"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="proj-field">
            <label className="proj-label" htmlFor="proj-desc">
              Description <span style={{ fontWeight: 400, color: "var(--text-soft)" }}>(optional)</span>
            </label>
            <textarea
              id="proj-desc"
              className="proj-textarea"
              rows={3}
              placeholder="Brief description of the project..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="proj-field">
            <label className="proj-label" htmlFor="proj-members">
              Invite Members <span style={{ fontWeight: 400, color: "var(--text-soft)" }}>(optional)</span>
            </label>
            <textarea
              id="proj-members"
              className="proj-textarea"
              rows={2}
              placeholder="alice@example.com, bob@example.com"
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
            />
            <span style={{ fontSize: 12, color: "var(--text-soft)" }}>
              Comma-separated email addresses of existing users.
            </span>
          </div>

          <div className="proj-form-actions">
            <button
              type="submit"
              className="proj-btn"
              disabled={submitting}
            >
              {submitting ? "Creating..." : "Create Project"}
            </button>
            <button
              type="button"
              className="proj-btn proj-btn--ghost"
              onClick={() => navigate("/projects")}
              disabled={submitting}
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};

export default CreateProject;
