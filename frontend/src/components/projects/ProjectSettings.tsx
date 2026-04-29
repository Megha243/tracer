import { useState } from "react";
import type { Project } from "../../types/project";

type Props = {
  project: Project;
  onUpdateProject: (data: { title?: string; description?: string | null }) => Promise<void>;
  onDeleteProject: () => Promise<void>;
};

const ProjectSettings = ({ project, onUpdateProject, onDeleteProject }: Props) => {
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onUpdateProject({
        title: title.trim(),
        description: description.trim() || null,
      });
    } catch {
      setError("Failed to update project.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${project.title}"? This cannot be undone.`,
      )
    ) return;
    await onDeleteProject();
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 16px", fontSize: 20 }}>Settings</h2>

      {error && (
        <div className="proj-alert" role="alert" style={{ marginBottom: 12 }}>
          <span>{error}</span>
        </div>
      )}

      <div className="proj-form" style={{ maxWidth: 480 }}>
        <div className="proj-field">
          <label className="proj-label" htmlFor="settings-title">Title</label>
          <input
            id="settings-title"
            className="proj-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="proj-field">
          <label className="proj-label" htmlFor="settings-desc">Description</label>
          <textarea
            id="settings-desc"
            className="proj-textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="proj-form-actions">
          <button
            type="button"
            className="proj-btn"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      <hr style={{ margin: "32px 0", borderColor: "var(--panel-border)" }} />

      <div>
        <h3 style={{ margin: "0 0 8px", fontSize: 16, color: "var(--danger)" }}>
          Danger Zone
        </h3>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "var(--text-soft)" }}>
          Deleting a project removes all its issues and members. This action cannot be undone.
        </p>
        <button
          type="button"
          className="proj-btn proj-btn--danger"
          onClick={() => void handleDelete()}
        >
          Delete Project
        </button>
      </div>
    </div>
  );
};

export default ProjectSettings;
