import { useState, useCallback } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import Spinner from "../components/Spinner";

import {
  useProject,
  useProjectIssues,
  useCreateProjectIssue,
  useUpdateProjectIssueOptimistic,
  useDeleteProjectIssue,
  useUpdateProject,
  useDeleteProject,
} from "../hooks/useProjectQueries";
import { removeProjectMember } from "../api/projects";
import type { Issue, IssueCreateRequest, IssueUpdateRequest } from "../types/api";
import { useAuth } from "../auth/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../hooks/queryClient";
import ProjectBoard from "../components/projects/ProjectBoard";
import ProjectList from "../components/projects/ProjectList";
import ProjectDetails from "../components/projects/ProjectDetails";
import ProjectMembers from "../components/projects/ProjectMembers";
import ProjectSettings from "../components/projects/ProjectSettings";
import IssueDrawer from "../components/projects/IssueDrawer";
import IssueComments from "../components/projects/IssueComments";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/toast";

type Tab = "board" | "list" | "details" | "members" | "settings";

const TABS: { key: Tab; label: string }[] = [
  { key: "board", label: "Board" },
  { key: "list", label: "List" },
  { key: "details", label: "Details" },
  { key: "members", label: "Members" },
  { key: "settings", label: "Settings" },
];

const ProjectDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const parsed = id ? Number(id) : NaN;
  const projectId = Number.isFinite(parsed) ? parsed : null;
  const { state: authState } = useAuth();
  const currentUserId = authState.user?.id ?? "";
  const qc = useQueryClient();

  const { data: project, isLoading: loading, error } = useProject(projectId);
  const { data: issues = [] } = useProjectIssues(projectId);

  const [tab, setTab] = useState<Tab>("board");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
  const [viewingIssueId, setViewingIssueId] = useState<number | null>(null);
  const [confirmDeleteIssueId, setConfirmDeleteIssueId] = useState<number | null>(null);
  const [confirmRemoveMemberId, setConfirmRemoveMemberId] = useState<string | null>(null);

  // Derive viewingIssue from live data so it stays fresh after mutations
  const viewingIssue = viewingIssueId != null ? issues.find((i) => i.id === viewingIssueId) ?? null : null;

  const createMut = useCreateProjectIssue(projectId);
  const updateMut = useUpdateProjectIssueOptimistic(projectId);
  const deleteMut = useDeleteProjectIssue(projectId);
  const updateProjectMut = useUpdateProject(projectId);
  const deleteProjectMut = useDeleteProject(projectId);
  const { addToast } = useToast();

  const handleCreateIssue = async (data: IssueCreateRequest) => {
    if (projectId == null) return;
    await createMut.mutateAsync(data);
    setDrawerOpen(false);
    addToast("success", "Issue created.");
  };

  const handleUpdateIssue = async (issueId: number, data: IssueUpdateRequest) => {
    await updateMut.mutateAsync({ issueId, data });
    setDrawerOpen(false);
    setEditingIssue(null);
    addToast("success", "Issue updated.");
  };

  const handleDeleteIssue = (issueId: number) => {
    setConfirmDeleteIssueId(issueId);
  };

  const confirmDeleteIssue = () => {
    if (confirmDeleteIssueId == null) return;
    deleteMut.mutate(confirmDeleteIssueId, { onSuccess: () => addToast("success", "Issue deleted.") });
    setViewingIssueId(null);
    setConfirmDeleteIssueId(null);
  };

  const [statusError, setStatusError] = useState<string | null>(null);

  const handleStatusChange = useCallback(async (issueId: number, newStatus: Issue["status"]) => {
    setStatusError(null);
    updateMut.mutate(
      { issueId, data: { status: newStatus } },
      {
        onSuccess: () => addToast("success", "Issue status updated."),
        onError: (err: Error) => { setStatusError(err.message || "Failed to update issue status."); addToast("error", "Failed to update status."); },
      },
    );
  }, [updateMut, addToast]);

  const openCreateDrawer = () => { setViewingIssueId(null); setEditingIssue(null); setDrawerOpen(true); };
  const openEditDrawer = (issue: Issue) => { setViewingIssueId(null); setEditingIssue(issue); setDrawerOpen(true); };
  const openDetailView = (issue: Issue) => { setDrawerOpen(false); setEditingIssue(null); setViewingIssueId(issue.id); };

  const handleUpdateProject = async (data: { title?: string; description?: string | null }) => {
    await updateProjectMut.mutateAsync(data);
  };

  const handleDeleteProject = async () => {
    await deleteProjectMut.mutateAsync();
    addToast("success", "Project deleted.");
    navigate("/projects", { replace: true });
  };

  const handleRemoveMember = async (memberId: string) => {
    setConfirmRemoveMemberId(memberId);
  };

  const confirmRemoveMember = async () => {
    if (projectId == null || confirmRemoveMemberId == null) return;
    try {
      await removeProjectMember(projectId, confirmRemoveMemberId);
      qc.invalidateQueries({ queryKey: queryKeys.projects.detail(projectId) });
      addToast("success", "Member removed.");
    } catch {
      addToast("error", "Failed to remove member.");
    }
    setConfirmRemoveMemberId(null);
  };

  const isOwner = project != null && project.created_by === currentUserId;

  if (loading) {
    return (
      <div className="page">
        <Spinner label="Loading project..." />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="page">
        <div className="empty">
          <p className="empty__title">Project not found</p>
          <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>This project doesn&apos;t exist or you don&apos;t have access.</p>
          <Link to="/projects" className="btn btn--secondary" style={{ marginTop: 8 }}>Back to projects</Link>
        </div>
      </div>
    );
  }

  const stats = [
    { label: "Total", value: issues.length },
    { label: "Open", value: issues.filter((i) => i.status === "open").length },
    { label: "In Progress", value: issues.filter((i) => i.status === "in_progress").length },
    { label: "Closed", value: issues.filter((i) => i.status === "closed").length },
  ];

  return (
    <div className="page">
      {statusError && <div className="alert alert--error" style={{ marginBottom: 12 }}>{statusError}</div>}

      {/* Hero */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 20 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--c-text-muted)", marginBottom: 4 }}>
            Project #{project.id}
          </p>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--c-text-strong)", margin: 0 }}>{project.title}</h1>
          {project.description && (
            <p style={{ fontSize: 13, color: "var(--c-text-muted)", marginTop: 4, marginBottom: 0 }}>{project.description}</p>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
          <button type="button" className="btn btn--primary" onClick={openCreateDrawer}>+ New Issue</button>
          {isOwner && (
            <button type="button" className="btn btn--secondary" onClick={() => setTab("settings")}>Manage Tags</button>
          )}
          <Link to="/projects" className="btn btn--ghost">All projects</Link>
        </div>
      </div>

      {/* Stats */}
      <div className="stats" style={{ marginBottom: 16 }}>
        {stats.map((s) => (
          <div key={s.label} className="stat">
            <div className="stat__label">{s.label}</div>
            <div className="stat__value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabbed content */}
      <div className="card" style={{ overflow: "hidden" }}>
        <div className="tabs" role="tablist">
          {TABS.filter((t) => t.key !== "settings" || isOwner).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`tabs__item${tab === t.key ? " tabs__item--active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ padding: 16 }} role="tabpanel">
          {viewingIssue && (tab === "board" || tab === "list") ? (
            <div>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setViewingIssueId(null)} style={{ marginBottom: 12 }}>
                &larr; Back to {tab}
              </button>

              <div className="card card--padded">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 16 }}>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: "var(--c-text-strong)" }}>{viewingIssue.title}</h2>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={() => openEditDrawer(viewingIssue)}>Edit</button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => handleDeleteIssue(viewingIssue.id)}>Delete</button>
                  </div>
                </div>

                <div className="detail-grid" style={{ marginBottom: 16 }}>
                  <div className="detail-item">
                    <div className="detail-item__label">Status</div>
                    <div className="detail-item__value">
                      <span className={`badge badge--${viewingIssue.status}`}>
                        {viewingIssue.status === "in_progress" ? "In progress" : viewingIssue.status.charAt(0).toUpperCase() + viewingIssue.status.slice(1)}
                      </span>
                    </div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-item__label">Priority</div>
                    <div className="detail-item__value">
                      <span className={`badge badge--${viewingIssue.priority}`}>
                        {viewingIssue.priority.charAt(0).toUpperCase() + viewingIssue.priority.slice(1)}
                      </span>
                    </div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-item__label">Assignee</div>
                    <div className="detail-item__value">{viewingIssue.assignee_name ?? "Unassigned"}</div>
                  </div>
                  <div className="detail-item">
                    <div className="detail-item__label">Issue ID</div>
                    <div className="detail-item__value" style={{ fontFamily: "var(--font-mono)" }}>#{viewingIssue.id}</div>
                  </div>
                  {viewingIssue.description && (
                    <div className="detail-item" style={{ gridColumn: "1 / -1" }}>
                      <div className="detail-item__label">Description</div>
                      <div className="detail-item__value" style={{ whiteSpace: "pre-wrap" }}>{viewingIssue.description}</div>
                    </div>
                  )}
                  {viewingIssue.tags.length > 0 && (
                    <div className="detail-item" style={{ gridColumn: "1 / -1" }}>
                      <div className="detail-item__label">Tags</div>
                      <div className="detail-item__value">
                        {viewingIssue.tags.map((t) => (
                          <span key={t.id} className="tag-chip" style={{ marginRight: 4 }}>{t.name}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <IssueComments issueId={viewingIssue.id} projectOwnerId={project.created_by} />
              </div>
            </div>
          ) : (
            <>
              {tab === "board" && (
                <ProjectBoard
                  issues={issues}
                  members={project.members}
                  onCreateIssue={openCreateDrawer}
                  onViewIssue={openDetailView}
                  onStatusChange={handleStatusChange}
                />
              )}
              {tab === "list" && (
                <ProjectList
                  issues={issues}
                  members={project.members}
                  onCreateIssue={openCreateDrawer}
                  onEditIssue={openEditDrawer}
                  onViewIssue={openDetailView}
                  onDeleteIssue={handleDeleteIssue}
                />
              )}
              {tab === "details" && (
                <ProjectDetails project={project} />
              )}
              {tab === "members" && (
                <ProjectMembers
                  projectId={project.id}
                  members={project.members}
                  isOwner={isOwner}
                  onRemoveMember={handleRemoveMember}
                />
              )}
              {tab === "settings" && isOwner && (
                <ProjectSettings
                  project={project}
                  onUpdateProject={handleUpdateProject}
                  onDeleteProject={handleDeleteProject}
                />
              )}
            </>
          )}
        </div>
      </div>

      {drawerOpen && (
        <IssueDrawer
          issue={editingIssue}
          projectId={project.id}
          members={project.members}
          onClose={() => { setDrawerOpen(false); setEditingIssue(null); }}
          onSubmit={async (data) => {
            if (editingIssue) {
              await handleUpdateIssue(editingIssue.id, data);
            } else {
              await handleCreateIssue({
                title: data.title ?? "",
                description: data.description ?? "",
                assignee_id: data.assignee_id ?? "",
                status: data.status,
                priority: data.priority,
                tags: data.tags,
              });
            }
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteIssueId != null}
        title="Delete Issue"
        message="Are you sure you want to delete this issue? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDeleteIssue}
        onCancel={() => setConfirmDeleteIssueId(null)}
      />

      <ConfirmDialog
        open={confirmRemoveMemberId != null}
        title="Remove Member"
        message="Are you sure you want to remove this member from the project?"
        confirmLabel="Remove"
        variant="danger"
        onConfirm={confirmRemoveMember}
        onCancel={() => setConfirmRemoveMemberId(null)}
      />
    </div>
  );
};

export default ProjectDetail;
