import { useState } from "react";
import type { Project } from "../../types/project";
import ConfirmDialog from "../ConfirmDialog";
import { extractErrorMessage } from "../../utils/errors";
import { useToast } from "../toast";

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
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { addToast } = useToast();

  const handleSave = async () => {
    if (!title.trim()) { setError("Title is required."); return; }
    setSaving(true);
    setError(null);
    try {
      await onUpdateProject({ title: title.trim(), description: description.trim() || null });
      addToast("success", "Project settings saved.");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to update project."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    await onDeleteProject();
    setConfirmOpen(false);
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600, color: "var(--c-text-strong)" }}>Settings</h2>

      {error && <div className="alert alert--error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 480 }}>
        <div className="field">
          <label className="field__label" htmlFor="settings-title">Title</label>
          <input id="settings-title" className="input" type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="settings-desc">Description</label>
          <textarea id="settings-desc" className="textarea" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div>
          <button type="button" className="btn btn--primary" disabled={saving} onClick={() => void handleSave()}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      <div className="danger-zone" style={{ marginTop: 28 }}>
        <h3 style={{ margin: "0 0 6px", fontSize: 14, fontWeight: 600, color: "var(--c-danger)" }}>Danger Zone</h3>
        <p>Deleting a project removes all its issues and members. This action cannot be undone.</p>
        <button type="button" className="btn btn--danger" onClick={() => setConfirmOpen(true)}>Delete Project</button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Project"
        message={`Are you sure you want to delete "${project.title}"? All issues and members will be removed. This cannot be undone.`}
        confirmLabel="Delete Project"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export default ProjectSettings;
