import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";

import {
  getProject,
  listProjectIssues,
  createProjectIssue,
  updateProjectIssue,
  deleteProjectIssue,
  updateProject,
  deleteProject as deleteProjectApi,
  removeProjectMember,
} from "../api/projects";
import type { Project } from "../types/project";
import type { Issue, IssueCreateRequest, IssueUpdateRequest } from "../types/api";
import { useAuth } from "../auth/useAuth";
import ProjectBoard from "../components/projects/ProjectBoard";
import ProjectList from "../components/projects/ProjectList";
import ProjectDetails from "../components/projects/ProjectDetails";
import ProjectMembers from "../components/projects/ProjectMembers";
import ProjectSettings from "../components/projects/ProjectSettings";
import IssueDrawer from "../components/projects/IssueDrawer";
import IssueComments from "../components/projects/IssueComments";

type Tab = "board" | "list" | "details" | "members" | "settings";

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "board", label: "Board", icon: "M4 5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5zm10-1a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-4zm-10 9a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3zm10-1a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1h-4z" },
  { key: "list", label: "List", icon: "M3 4.5h18M3 9.5h18M3 14.5h18M3 19.5h18" },
  { key: "details", label: "Details", icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5h-2v2h2V7zm0 4h-2v6h2v-6z" },
  { key: "members", label: "Members", icon: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" },
  { key: "settings", label: "Settings", icon: "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.61 3.61 0 0 1 8.4 12 3.61 3.61 0 0 1 12 8.4a3.61 3.61 0 0 1 3.6 3.6 3.61 3.61 0 0 1-3.6 3.6z" },
];

const ProjectDetail = () => {
  const { id } = useParams<{ id: string }>();
  const parsed = id ? Number(id) : NaN;
  const projectId = Number.isFinite(parsed) ? parsed : null;
  const { state: authState } = useAuth();
  const currentUserId = authState.user?.id ?? "";

  const [project, setProject] = useState<Project | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("board");

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);

  // Detail view state
  const [viewingIssue, setViewingIssue] = useState<Issue | null>(null);

  const loadData = useCallback(async () => {
    if (projectId == null) return;
    setLoading(true);
    setError(null);
    try {
      const [proj, iss] = await Promise.all([
        getProject(projectId),
        listProjectIssues(projectId),
      ]);
      setProject(proj);
      setIssues(iss);
    } catch {
      setError("Failed to load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { void loadData(); }, [loadData]);

  // Issue actions
  const handleCreateIssue = async (data: IssueCreateRequest) => {
    if (projectId == null) return;
    await createProjectIssue(projectId, data);
    await loadData();
    setDrawerOpen(false);
  };

  const handleUpdateIssue = async (issueId: number, data: IssueUpdateRequest) => {
    if (projectId == null) return;
    await updateProjectIssue(projectId, issueId, data);
    await loadData();
    setDrawerOpen(false);
    setEditingIssue(null);
  };

  const handleDeleteIssue = async (issueId: number) => {
    if (projectId == null) return;
    await deleteProjectIssue(projectId, issueId);
    await loadData();
    setViewingIssue(null);
  };

  const handleStatusChange = async (issueId: number, newStatus: Issue["status"]) => {
    if (projectId == null) return;
    setIssues((prev) => prev.map((i) => (i.id === issueId ? { ...i, status: newStatus } : i)));
    try {
      await updateProjectIssue(projectId, issueId, { status: newStatus });
    } catch {
      await loadData();
    }
  };

  const openCreateDrawer = () => { setViewingIssue(null); setEditingIssue(null); setDrawerOpen(true); };
  const openEditDrawer = (issue: Issue) => { setViewingIssue(null); setEditingIssue(issue); setDrawerOpen(true); };
  const openDetailView = (issue: Issue) => { setDrawerOpen(false); setEditingIssue(null); setViewingIssue(issue); };

  // Project actions
  const handleUpdateProject = async (data: { title?: string; description?: string | null }) => {
    if (projectId == null) return;
    await updateProject(projectId, data);
    await loadData();
  };

  const handleDeleteProject = async () => {
    if (projectId == null) return;
    await deleteProjectApi(projectId);
    window.location.href = "/projects";
  };

  // Member actions
  const handleRemoveMember = async (memberId: string) => {
    if (projectId == null) return;
    await removeProjectMember(projectId, memberId);
    await loadData();
  };

  const isOwner = project != null && project.created_by === currentUserId;

  if (loading) {
    return (
      <div className="page">
        <div className="empty">
          <span className="auth__spinner" style={{ width: 20, height: 20, borderWidth: 2, borderColor: "var(--c-border-strong)", borderTopColor: "var(--c-primary)" }} />
          <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>Loading project...</p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="page">
        <div className="empty">
          <p className="empty__title">Project not found</p>
          <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>{error ?? "This project doesn't exist or you don't have access."}</p>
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
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setViewingIssue(null)}
                style={{ marginBottom: 12 }}
              >
                &larr; Back to {tab}
              </button>

              <div className="card card--padded">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 16 }}>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: "var(--c-text-strong)" }}>{viewingIssue.title}</h2>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={() => openEditDrawer(viewingIssue)}>Edit</button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => void handleDeleteIssue(viewingIssue.id)}>Delete</button>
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
              onEditIssue={openEditDrawer}
              onViewIssue={openDetailView}
              onDeleteIssue={handleDeleteIssue}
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
              });
            }
          }}
        />
      )}
    </div>
  );
};

export default ProjectDetail;
