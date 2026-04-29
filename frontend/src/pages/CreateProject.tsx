import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { createProject } from "../api/projects";
import "./projects.css";

const CreateProject = () => {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [memberEmails, setMemberEmails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = name.trim().length > 0 && !submitting;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setError(null);

    try {
      const emails = memberEmails
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const project = await createProject({
        name: name.trim(),
        description: description.trim() || null,
        member_emails: emails.length > 0 ? emails : undefined,
      });

      navigate(`/projects/${project.id}`);
    } catch {
      setError("Failed to create project. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="proj-page">
      <section className="proj-hero proj-panel">
        <div className="proj-hero-copy">
          <p className="proj-kicker">New project</p>
          <h1 className="proj-title">Create Project</h1>
          <p className="proj-subtitle">
            Set up a new project for your team. You can add members and
            configure settings later.
          </p>
        </div>
        <div className="proj-hero-actions">
          <Link to="/projects" className="proj-btn proj-btn--ghost">
            Cancel
          </Link>
        </div>
      </section>

      {error && (
        <div className="proj-alert" role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className="proj-panel">
        <div className="proj-form-layout">
          <div className="proj-form-aside">
            <p className="proj-kicker">Details</p>
            <h2 style={{ margin: "0 0 8px" }}>Project info</h2>
            <p style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.6 }}>
              Give your project a name and optional description. A short key
              will be generated automatically.
            </p>
          </div>

          <div className="proj-form-panel">
            <form className="proj-form" onSubmit={(e) => void onSubmit(e)}>
              <div className="proj-field">
                <label htmlFor="proj-name">Project Name *</label>
                <input
                  id="proj-name"
                  className="proj-input"
                  type="text"
                  placeholder="e.g. Tracer Frontend"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="proj-field">
                <label htmlFor="proj-desc">Description</label>
                <textarea
                  id="proj-desc"
                  className="proj-textarea"
                  placeholder="What is this project about?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <span className="proj-field-hint">Optional</span>
              </div>

              <div className="proj-field">
                <label htmlFor="proj-members">Invite Members</label>
                <input
                  id="proj-members"
                  className="proj-input"
                  type="text"
                  placeholder="alice@email.com, bob@email.com"
                  value={memberEmails}
                  onChange={(e) => setMemberEmails(e.target.value)}
                />
                <span className="proj-field-hint">
                  Comma-separated emails. You can also add members later.
                </span>
              </div>

              <div className="proj-form-actions">
                <button
                  type="submit"
                  className="proj-btn"
                  disabled={!canSubmit}
                >
                  {submitting ? "Creating..." : "Create Project"}
                </button>
                <Link to="/projects" className="proj-btn proj-btn--ghost">
                  Cancel
                </Link>
              </div>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
};

export default CreateProject;
