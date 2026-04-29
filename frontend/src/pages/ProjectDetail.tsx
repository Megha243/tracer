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
  addProjectMember,
  removeProjectMember,
  getCurrentUserId,
} from "../api/projects";
import type { Project, ProjectIssue } from "../types/project";
import ProjectBoard from "../components/projects/ProjectBoard";
import ProjectList from "../components/projects/ProjectList";
import ProjectDetails from "../components/projects/ProjectDetails";
import ProjectMembers from "../components/projects/ProjectMembers";
import ProjectSettings from "../components/projects/ProjectSettings";
import IssueDrawer from "../components/projects/IssueDrawer";
import "./projects.css";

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
  const [project, setProject] = useState<Project | null>(null);
  const [issues, setIssues] = useState<ProjectIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("board");

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<ProjectIssue | null>(null);

  // Detail view state (clicking a card shows read-only detail)
  const [viewingIssue, setViewingIssue] = useState<ProjectIssue | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [proj, iss] = await Promise.all([
        getProject(id),
        listProjectIssues(id),
      ]);
      setProject(proj);
      setIssues(iss);
    } catch {
      setError("Failed to load project.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void loadData(); }, [loadData]);

  // Issue actions
  const handleCreateIssue = async (data: {
    title: string;
    description?: string;
    status?: string;
    priority?: string;
    assignee_id?: string;
  }) => {
    if (!id) return;
    await createProjectIssue(id, data);
    await loadData();
    setDrawerOpen(false);
  };

  const handleUpdateIssue = async (
    issueId: number,
    data: {
      title?: string;
      description?: string;
      status?: string;
      priority?: string;
      assignee_id?: string;
    },
  ) => {
    if (!id) return;
    await updateProjectIssue(id, issueId, data);
    await loadData();
    setDrawerOpen(false);
    setEditingIssue(null);
  };

  const handleDeleteIssue = async (issueId: number) => {
    if (!id) return;
    await deleteProjectIssue(id, issueId);
    await loadData();
    setViewingIssue(null);
  };

  const handleStatusChange = async (issueId: number, newStatus: ProjectIssue["status"]) => {
    if (!id) return;
    // Optimistic update: move card immediately in local state
    setIssues((prev) =>
      prev.map((i) => (i.id === issueId ? { ...i, status: newStatus } : i)),
    );
    try {
      await updateProjectIssue(id, issueId, { status: newStatus });
    } catch {
      // Revert on failure
      await loadData();
    }
  };

  const openCreateDrawer = () => {
    setViewingIssue(null);
    setEditingIssue(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (issue: ProjectIssue) => {
    setViewingIssue(null);
    setEditingIssue(issue);
    setDrawerOpen(true);
  };

  const openDetailView = (issue: ProjectIssue) => {
    setDrawerOpen(false);
    setEditingIssue(null);
    setViewingIssue(issue);
  };

  // Project actions
  const handleUpdateProject = async (data: { name?: string; description?: string | null }) => {
    if (!id) return;
    await updateProject(id, data);
    await loadData();
  };

  const handleDeleteProject = async () => {
    if (!id) return;
    await deleteProjectApi(id);
    window.location.href = "/projects";
  };

  // Member actions
  const handleAddMember = async (email: string) => {
    if (!id) return;
    await addProjectMember(id, email);
    await loadData();
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!id) return;
    await removeProjectMember(id, memberId);
    await loadData();
  };

  if (loading) {
    return (
      <main className="proj-page">
        <div className="proj-info">Loading project...</div>
      </main>
    );
  }

  if (error || !project) {
    return (
      <main className="proj-page">
        <div className="proj-alert" role="alert">
          <span>{error ?? "Project not found."}</span>
          <Link to="/projects" className="proj-btn proj-btn--ghost">
            Back to projects
          </Link>
        </div>
      </main>
    );
  }

  const stats = [
    { label: "Total Issues", value: issues.length },
    { label: "Open", value: issues.filter((i) => i.status === "open").length },
    { label: "In Progress", value: issues.filter((i) => i.status === "in_progress").length },
    { label: "Closed", value: issues.filter((i) => i.status === "closed").length },
  ];

  return (
    <main className="proj-page">
      <section className="proj-hero proj-panel">
        <div className="proj-hero-copy">
          <p className="proj-kicker">Project / {project.key}</p>
          <h1 className="proj-title">{project.name}</h1>
          {project.description && (
            <p className="proj-subtitle">{project.description}</p>
          )}
        </div>
        <div className="proj-hero-actions">
          <button
            type="button"
            className="proj-btn"
            onClick={openCreateDrawer}
          >
            + New Issue
          </button>
          <Link to="/projects" className="proj-btn proj-btn--ghost">
            All projects
          </Link>
        </div>
      </section>

      <section className="proj-stats">
        {stats.map((s) => (
          <article key={s.label} className="proj-stat-card">
            <span className="proj-stat-label">{s.label}</span>
            <strong className="proj-stat-value">{s.value}</strong>
          </article>
        ))}
      </section>

      <section className="proj-panel">
        <div className="proj-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`proj-tab${tab === t.key ? " proj-tab--active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="proj-tab-content" role="tabpanel">
          {viewingIssue && (tab === "board" || tab === "list") ? (
            /* ── Inline issue detail view ──────────────── */
            <div className="home__issue-detail">
              <button
                type="button"
                className="proj-btn proj-btn--ghost proj-btn--sm"
                onClick={() => setViewingIssue(null)}
                style={{ marginBottom: 16 }}
              >
                &larr; Back to {tab === "board" ? "board" : "list"}
              </button>

              <div className="home__issue-detail-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, marginBottom: 16 }}>
                  <h2 style={{ margin: 0, fontSize: 22 }}>{viewingIssue.title}</h2>
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="proj-btn proj-btn--sm"
                      onClick={() => openEditDrawer(viewingIssue)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="proj-btn proj-btn--danger proj-btn--sm"
                      onClick={() => void handleDeleteIssue(viewingIssue.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="proj-details-grid">
                  <dl className="proj-detail-card">
                    <dt>Status</dt>
                    <dd>
                      <span className={`proj-badge proj-badge--${viewingIssue.status}`}>
                        {viewingIssue.status === "in_progress" ? "In progress" : viewingIssue.status.charAt(0).toUpperCase() + viewingIssue.status.slice(1)}
                      </span>
                    </dd>
                  </dl>
                  <dl className="proj-detail-card">
                    <dt>Priority</dt>
                    <dd>
                      <span className={`proj-badge proj-badge--${viewingIssue.priority}`}>
                        {viewingIssue.priority.charAt(0).toUpperCase() + viewingIssue.priority.slice(1)}
                      </span>
                    </dd>
                  </dl>
                  <dl className="proj-detail-card">
                    <dt>Assignee</dt>
                    <dd>{viewingIssue.assignee_name ?? "Unassigned"}</dd>
                  </dl>
                  <dl className="proj-detail-card">
                    <dt>Issue ID</dt>
                    <dd>#{viewingIssue.id}</dd>
                  </dl>
                  {viewingIssue.description && (
                    <dl className="proj-detail-card" style={{ gridColumn: "1 / -1" }}>
                      <dt>Description</dt>
                      <dd style={{ whiteSpace: "pre-wrap" }}>{viewingIssue.description}</dd>
                    </dl>
                  )}
                </div>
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
              members={project.members}
              isOwner={project.created_by === getCurrentUserId()}
              onAddMember={handleAddMember}
              onRemoveMember={handleRemoveMember}
            />
          )}
          {tab === "settings" && (
            <ProjectSettings
              project={project}
              onUpdateProject={handleUpdateProject}
              onDeleteProject={handleDeleteProject}
            />
          )}
            </>
          )}
        </div>
      </section>

      {drawerOpen && (
        <IssueDrawer
          issue={editingIssue}
          members={project.members}
          onClose={() => { setDrawerOpen(false); setEditingIssue(null); }}
          onSubmit={async (data) => {
            if (editingIssue) {
              await handleUpdateIssue(editingIssue.id, data);
            } else {
              await handleCreateIssue({ ...data, title: data.title ?? "" });
            }
          }}
        />
      )}
    </main>
  );
};

export default ProjectDetail;
