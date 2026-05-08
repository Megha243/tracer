import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createProject } from "../api/projects";
import { checkEmails } from "../api/users";
import { extractErrorMessage } from "../utils/errors";
import { useToast } from "../components/toast";

const CreateProject = () => {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [emails, setEmails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailErrors, setEmailErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError("Project title is required."); return; }
    setSubmitting(true); setError(null); setEmailErrors([]);
    try {
      const memberEmails = emails.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);

      // Validate emails exist in the system before creating the project
      if (memberEmails.length > 0) {
        const result = await checkEmails(memberEmails);
        if (result.invalid.length > 0) {
          setEmailErrors(result.invalid);
          setError(`The following emails are not registered: ${result.invalid.join(", ")}`);
          setSubmitting(false);
          return;
        }
      }

      const project = await createProject({
        title: title.trim(),
        description: description.trim() || undefined,
        member_emails: memberEmails.length > 0 ? memberEmails : undefined,
      });
      addToast("success", "Project created.");
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to create project."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <div className="page__header">
        <div className="page__header-left">
          <h1 className="page__title">Create Project</h1>
          <p className="page__desc">Set up a new project for your team</p>
        </div>
      </div>

      <div className="card card--padded" style={{ maxWidth: 560 }}>
        {error && <div className="alert alert--error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

        <form style={{ display: "flex", flexDirection: "column", gap: 14 }} onSubmit={onSubmit}>
          <div className="field">
            <label className="field__label" htmlFor="proj-title">Title</label>
            <input id="proj-title" className="input" type="text" placeholder="My Project" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="proj-desc">
              Description <span style={{ fontWeight: 400, color: "var(--c-text-muted)" }}>(optional)</span>
            </label>
            <textarea id="proj-desc" className="textarea" rows={3} placeholder="Brief description..." value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="proj-members">
              Invite Members <span style={{ fontWeight: 400, color: "var(--c-text-muted)" }}>(optional)</span>
            </label>
            <textarea id="proj-members" className="textarea" rows={2} placeholder="alice@example.com, bob@example.com" value={emails} onChange={(e) => { setEmails(e.target.value); setEmailErrors([]); }} />
            <span className="field__hint">Comma-separated emails of existing users.</span>
            {emailErrors.length > 0 && (
              <span className="field__error">Not found: {emailErrors.join(", ")}</span>
            )}
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button type="submit" className="btn btn--primary btn--lg" disabled={submitting}>
              {submitting ? "Creating..." : "Create Project"}
            </button>
            <button type="button" className="btn btn--secondary btn--lg" onClick={() => navigate("/projects")} disabled={submitting}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateProject;
