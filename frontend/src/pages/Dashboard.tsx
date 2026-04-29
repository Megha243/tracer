import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";

import {
  listProjects,
  listProjectIssues,
  updateProjectIssue,
  createProjectIssue,
  deleteProjectIssue,
} from "../api/projects";
import type { Project } from "../types/project";
import type { Issue, IssueCreateRequest, IssueUpdateRequest } from "../types/api";
import IssueDrawer from "../components/projects/IssueDrawer";
import IssueComments from "../components/projects/IssueComments";
import "./projects.css";

type StatusTab = "all" | "open" | "in_progress" | "closed";

const STATUS_TABS: { key: StatusTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "open", label: "To Do" },
  { key: "in_progress", label: "Ongoing" },
  { key: "closed", label: "Done" },
];

const priorityLabel = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);
const statusLabel = (s: string) =>
  s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);

const Dashboard = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Selected project
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [statusTab, setStatusTab] = useState<StatusTab>("all");

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);

  // Detail view state (clicking a card shows read-only detail)
  const [viewingIssue, setViewingIssue] = useState<Issue | null>(null);

  // Drag state
  const dragItemId = useRef<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<Issue["status"] | null>(null);

  // ── Load projects ──────────────────────────────────────
  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjects();
      setProjects(data);
      // Auto-select first project
      if (data.length > 0) {
        setSelectedId((prev) => prev ?? data[0].id);
      }
      setLoading(false);
    } catch {
      setError("Could not load projects.");
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  // ── Load issues for selected project ───────────────────
  const loadIssues = useCallback(async (projectId: number) => {
    setIssuesLoading(true);
    try {
      const data = await listProjectIssues(projectId);
      setIssues(data);
    } catch {
      setIssues([]);
    }
    setIssuesLoading(false);
  }, []);

  useEffect(() => {
    if (selectedId != null) {
      void loadIssues(selectedId);
    } else {
      setIssues([]);
    }
  }, [selectedId, loadIssues]);

  const selectedProject = projects.find((p) => p.id === selectedId) ?? null;

  // ── Optimistic drag-and-drop status change ─────────────
  const handleStatusChange = useCallback(
    async (issueId: number, newStatus: Issue["status"]) => {
      if (selectedId == null) return;

      // Optimistic update: immediately move the card in local state
      setIssues((prev) =>
        prev.map((i) => (i.id === issueId ? { ...i, status: newStatus } : i)),
      );

      try {
        await updateProjectIssue(selectedId, issueId, { status: newStatus });
      } catch {
        // Revert on failure
        await loadIssues(selectedId);
      }
    },
    [selectedId, loadIssues],
  );

  const handleCreateIssue = async (data: IssueCreateRequest) => {
    if (selectedId == null) return;
    await createProjectIssue(selectedId, data);
    await loadIssues(selectedId);
    setDrawerOpen(false);
  };

  const handleUpdateIssue = async (
    issueId: number,
    data: IssueUpdateRequest,
  ) => {
    if (selectedId == null) return;
    await updateProjectIssue(selectedId, issueId, data);
    await loadIssues(selectedId);
    setDrawerOpen(false);
    setEditingIssue(null);
  };

  const handleDeleteIssue = async (issueId: number) => {
    if (selectedId == null) return;
    await deleteProjectIssue(selectedId, issueId);
    await loadIssues(selectedId);
    setViewingIssue(null);
  };

  // ── Drawer helpers ─────────────────────────────────────
  const openCreateDrawer = () => {
    setViewingIssue(null);
    setEditingIssue(null);
    setDrawerMode("create");
    setDrawerOpen(true);
  };

  const openEditDrawer = (issue: Issue) => {
    setViewingIssue(null);
    setEditingIssue(issue);
    setDrawerMode("edit");
    setDrawerOpen(true);
  };

  // ── Drag-and-drop ─────────────────────────────────────
  const onDragStart = (issueId: number) => { dragItemId.current = issueId; };
  const onDragOver = (e: React.DragEvent, col: Issue["status"]) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverCol(col);
  };
  const onDragLeave = () => { setDragOverCol(null); };
  const onDrop = (col: Issue["status"]) => {
    const id = dragItemId.current;
    dragItemId.current = null;
    setDragOverCol(null);
    if (id === null) return;
    const issue = issues.find((i) => i.id === id);
    if (!issue || issue.status === col) return;
    void handleStatusChange(id, col);
  };
  const onDragEnd = () => { dragItemId.current = null; setDragOverCol(null); };

  // ── Board columns — when a specific status tab is selected, show only that column ──
  const allBoardColumns: { key: Issue["status"]; label: string }[] = [
    { key: "open", label: "To Do" },
    { key: "in_progress", label: "Ongoing" },
    { key: "closed", label: "Done" },
  ];

  const boardColumns = statusTab === "all"
    ? allBoardColumns
    : allBoardColumns.filter((c) => c.key === statusTab);

  const grouped = boardColumns.map((col) => ({
    ...col,
    items: issues.filter((i) => i.status === col.key),
  }));

  return (
    <div className="home">
      {error && (
        <div className="proj-alert" role="alert" style={{ margin: "16px 24px 0" }}>
          <span>{error}</span>
        </div>
      )}

      <div className="home__layout">
        {/* ── Left: Project list ─────────────────────────── */}
        <aside className="home__sidebar">
          <div className="home__sidebar-head">
            <span className="home__sidebar-label">PROJECTS</span>
            <div className="home__status-tabs">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`home__status-tab${statusTab === t.key ? " home__status-tab--active" : ""}`}
                  onClick={() => setStatusTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="home__project-list">
            {loading && (
              <p className="home__muted">Loading...</p>
            )}

            {!loading && projects.length === 0 && (
              <p className="home__muted">No projects yet.</p>
            )}

            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`home__project-item${selectedId === p.id ? " home__project-item--active" : ""}`}
                onClick={() => { setSelectedId(p.id); setViewingIssue(null); }}
              >
                {p.title}
              </button>
            ))}
          </div>

          <Link to="/projects/new" className="home__add-project">
            + New Project
          </Link>
        </aside>

        {/* ── Right: Kanban board / issue detail / empty ── */}
        <main className="home__content">
          {!selectedProject ? (
            <div className="home__empty">
              <div className="home__empty-icon" aria-hidden="true">
                <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <h2 className="home__empty-title">No tasks yet</h2>
              <p className="home__empty-desc">Select a project or create a new one.</p>
            </div>
          ) : viewingIssue ? (
            /* ── Issue detail view ──────────────────────── */
            <div className="home__issue-detail">
              <button
                type="button"
                className="proj-btn proj-btn--ghost proj-btn--sm"
                onClick={() => setViewingIssue(null)}
                style={{ marginBottom: 16 }}
              >
                &larr; Back to board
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
                        {statusLabel(viewingIssue.status)}
                      </span>
                    </dd>
                  </dl>
                  <dl className="proj-detail-card">
                    <dt>Priority</dt>
                    <dd>
                      <span className={`proj-badge proj-badge--${viewingIssue.priority}`}>
                        {priorityLabel(viewingIssue.priority)}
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

                {/* Comments section */}
                <IssueComments
                  issueId={viewingIssue.id}
                  projectOwnerId={selectedProject.created_by}
                />
              </div>
            </div>
          ) : (
            /* ── Kanban board ───────────────────────────── */
            <div className="home__board-wrap">
              <div className="home__board-header">
                <div>
                  <Link
                    to={`/projects/${selectedProject.id}`}
                    style={{ textDecoration: "none", color: "var(--text-h)" }}
                  >
                    <h2 style={{ margin: 0, fontSize: 20 }}>{selectedProject.title}</h2>
                  </Link>
                  {selectedProject.description && (
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-soft)" }}>
                      {selectedProject.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="proj-btn proj-btn--sm"
                  onClick={openCreateDrawer}
                >
                  + New Issue
                </button>
              </div>

              {issuesLoading && (
                <p className="home__muted" style={{ padding: "12px 0" }}>Loading issues...</p>
              )}

              {!issuesLoading && (
                <div className={`proj-board${grouped.length === 1 ? " proj-board--single" : ""}`}>
                  {grouped.map((col) => (
                    <div
                      key={col.key}
                      className={`proj-board-col${dragOverCol === col.key ? " proj-board-col--dragover" : ""}`}
                      onDragOver={(e) => onDragOver(e, col.key)}
                      onDragLeave={onDragLeave}
                      onDrop={() => onDrop(col.key)}
                    >
                      <div className="proj-board-col-header">
                        <span className="proj-board-col-title">{col.label}</span>
                        <span className="proj-board-col-count">{col.items.length}</span>
                      </div>

                      {col.items.length === 0 ? (
                        <div className="proj-board-empty">
                          {dragOverCol === col.key ? "Drop here" : "No issues"}
                        </div>
                      ) : (
                        col.items.map((issue) => (
                          <div
                            key={issue.id}
                            className="proj-board-card"
                            draggable
                            onDragStart={() => onDragStart(issue.id)}
                            onDragEnd={onDragEnd}
                            onClick={() => setViewingIssue(issue)}
                            onKeyDown={(e) => { if (e.key === "Enter") setViewingIssue(issue); }}
                            role="button"
                            tabIndex={0}
                          >
                            <div className="proj-board-card-title">{issue.title}</div>
                            <div className="proj-board-card-meta">
                              <span className={`proj-badge proj-badge--${issue.priority}`}>
                                {priorityLabel(issue.priority)}
                              </span>
                              {issue.assignee_name && (
                                <span>{issue.assignee_name}</span>
                              )}
                              <span style={{ marginLeft: "auto", fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-soft)" }}>
                                #{issue.id}
                              </span>
                            </div>
                          </div>
                        ))
                      )}

                      <button
                        type="button"
                        className="home__add-issue-btn"
                        onClick={openCreateDrawer}
                      >
                        + Add Issue
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Issue drawer (create / edit) */}
      {drawerOpen && selectedProject && (
        <IssueDrawer
          issue={drawerMode === "edit" ? editingIssue : null}
          members={selectedProject.members}
          onClose={() => { setDrawerOpen(false); setEditingIssue(null); }}
          onSubmit={async (data) => {
            if (drawerMode === "edit" && editingIssue) {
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
          onDelete={drawerMode === "edit" && editingIssue ? () => handleDeleteIssue(editingIssue.id) : undefined}
        />
      )}
    </div>
  );
};

export default Dashboard;
