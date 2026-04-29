import { useState } from "react";
import type { Project } from "../../types/project";

type Props = {
  project: Project;
  onUpdateProject: (data: { name?: string; description?: string | null }) => Promise<void>;
  onDeleteProject: () => Promise<void>;
};

const ProjectSettings = ({ project, onUpdateProject, onDeleteProject }: Props) => {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      await onUpdateProject({
        name: name.trim(),
        description: description.trim() || null,
      });
      setSuccess(true);
    } catch {
      setError("Failed to update project.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      await onDeleteProject();
    } catch {
      setError("Failed to delete project.");
      setDeleting(false);
    }
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 16px", fontSize: 20 }}>Settings</h2>

      {error && (
        <div className="proj-alert" role="alert" style={{ marginBottom: 12 }}>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="proj-info" style={{ marginBottom: 12 }}>
          Project updated successfully.
        </div>
      )}

      <div className="proj-settings-section">
        <h3>General</h3>
        <div className="proj-form" style={{ maxWidth: 480 }}>
          <div className="proj-field">
            <label htmlFor="settings-name">Project Name</label>
            <input
              id="settings-name"
              className="proj-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="proj-field">
            <label htmlFor="settings-desc">Description</label>
            <textarea
              id="settings-desc"
              className="proj-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="proj-form-actions">
            <button
              type="button"
              className="proj-btn"
              disabled={saving || !name.trim()}
              onClick={() => void handleSave()}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </div>

      <div className="proj-settings-section">
        <h3>Danger Zone</h3>
        <div className="proj-danger-zone">
          <p>
            Deleting this project will permanently remove all issues, members,
            and data. This action cannot be undone.
          </p>
          <button
            type="button"
            className="proj-btn proj-btn--danger"
            disabled={deleting}
            onClick={() => void handleDelete()}
          >
            {deleting ? "Deleting..." : "Delete Project"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProjectSettings;
