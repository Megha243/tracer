import { useState } from "react";
import type { Project } from "../../types/project";
import ConfirmDialog from "../ConfirmDialog";
import { extractErrorMessage } from "../../utils/errors";
import { useToast } from "../toast";
import { useProjectTags, useCreateProjectTag, useDeleteProjectTag } from "../../hooks/useProjectQueries";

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

  // Tag management
  const { data: projectTags = [] } = useProjectTags(project.id);
  const createTagMut = useCreateProjectTag(project.id);
  const deleteTagMut = useDeleteProjectTag(project.id);
  const [newTag, setNewTag] = useState("");
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<number | null>(null);

  const handleAddTag = async () => {
    const name = newTag.trim().toLowerCase();
    if (!name) return;
    try {
      await createTagMut.mutateAsync(name);
      setNewTag("");
      addToast("success", `Tag "${name}" created.`);
    } catch (err) {
      addToast("error", extractErrorMessage(err, "Failed to create tag."));
    }
  };

  const handleDeleteTag = async (tagId: number) => {
    try {
      await deleteTagMut.mutateAsync(tagId);
      addToast("success", "Tag deleted.");
    } catch (err) {
      addToast("error", extractErrorMessage(err, "Failed to delete tag."));
    } finally {
      setConfirmDeleteTagId(null);
    }
  };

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
    try {
      await onDeleteProject();
      setConfirmOpen(false);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to delete project."));
      setConfirmOpen(false);
    }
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

      {/* Tag Management */}
      <div style={{ marginTop: 28 }}>
        <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--c-text-strong)" }}>Project Tags</h3>
        <p style={{ fontSize: 13, color: "var(--c-text-muted)", marginBottom: 12 }}>
          Define reusable tags for issues in this project. Members can select from these when creating or editing issues.
        </p>

        <div style={{ display: "flex", gap: 8, marginBottom: 12, maxWidth: 480 }}>
          <input
            className="input"
            type="text"
            placeholder="New tag name..."
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleAddTag(); } }}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={!newTag.trim() || createTagMut.isPending}
            onClick={() => void handleAddTag()}
          >
            {createTagMut.isPending ? "Adding..." : "Add Tag"}
          </button>
        </div>

        {projectTags.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>No tags yet. Add one above.</p>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {projectTags.map((t) => (
              <span key={t.id} className="tag-input__chip" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                {t.name}
                <button
                  type="button"
                  className="tag-input__remove"
                  onClick={() => setConfirmDeleteTagId(t.id)}
                  aria-label={`Delete tag ${t.name}`}
                >
                  &times;
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteTagId != null}
        title="Delete Tag"
        message="Are you sure? This will remove the tag definition. Existing issues that use this tag name will keep their tags."
        confirmLabel="Delete"
        variant="warning"
        onConfirm={() => confirmDeleteTagId != null ? void handleDeleteTag(confirmDeleteTagId) : undefined}
        onCancel={() => setConfirmDeleteTagId(null)}
      />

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
