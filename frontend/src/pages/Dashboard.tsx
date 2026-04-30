import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import {
  listProjects, listProjectIssues, updateProjectIssue,
  createProjectIssue, deleteProjectIssue,
} from "../api/projects";
import type { Project } from "../types/project";
import type { Issue, IssueCreateRequest, IssueUpdateRequest } from "../types/api";
import IssueDrawer from "../components/projects/IssueDrawer";
import IssueComments from "../components/projects/IssueComments";

type StatusTab = "all" | "open" | "in_progress" | "closed";
const STATUS_TABS: { key: StatusTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "open", label: "To Do" },
  { key: "in_progress", label: "Ongoing" },
  { key: "closed", label: "Done" },
];

const statusLabel = (s: string) => s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);
const priorityLabel = (p: string) => p.charAt(0).toUpperCase() + p.slice(1);

const Dashboard = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
  const [viewingIssue, setViewingIssue] = useState<Issue | null>(null);
  const dragItemId = useRef<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<Issue["status"] | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await listProjects();
      setProjects(data);
      if (data.length > 0) setSelectedId((prev) => prev ?? data[0].id);
    } catch { setError("Could not load projects."); }
    setLoading(false);
  }, []);

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  const loadIssues = useCallback(async (projectId: number) => {
    setIssuesLoading(true);
    try { setIssues(await listProjectIssues(projectId)); } catch { setIssues([]); }
    setIssuesLoading(false);
  }, []);

  useEffect(() => {
    if (selectedId != null) void loadIssues(selectedId);
    else setIssues([]);
  }, [selectedId, loadIssues]);

  const selectedProject = projects.find((p) => p.id === selectedId) ?? null;

  const handleStatusChange = useCallback(async (issueId: number, newStatus: Issue["status"]) => {
    if (selectedId == null) return;
    setIssues((prev) => prev.map((i) => (i.id === issueId ? { ...i, status: newStatus } : i)));
    try { await updateProjectIssue(selectedId, issueId, { status: newStatus }); }
    catch { await loadIssues(selectedId); }
  }, [selectedId, loadIssues]);

  const handleCreateIssue = async (data: IssueCreateRequest) => {
    if (selectedId == null) return;
    await createProjectIssue(selectedId, data);
    await loadIssues(selectedId);
    setDrawerOpen(false);
  };

  const handleUpdateIssue = async (issueId: number, data: IssueUpdateRequest) => {
    if (selectedId == null) return;
    await updateProjectIssue(selectedId, issueId, data);
    await loadIssues(selectedId);
    setDrawerOpen(false); setEditingIssue(null);
  };

  const handleDeleteIssue = async (issueId: number) => {
    if (selectedId == null) return;
    await deleteProjectIssue(selectedId, issueId);
    await loadIssues(selectedId);
    setViewingIssue(null);
  };

  const openCreateDrawer = () => { setViewingIssue(null); setEditingIssue(null); setDrawerMode("create"); setDrawerOpen(true); };
  const openEditDrawer = (issue: Issue) => { setViewingIssue(null); setEditingIssue(issue); setDrawerMode("edit"); setDrawerOpen(true); };

  const onDragStart = (id: number) => { dragItemId.current = id; };
  const onDragOver = (e: React.DragEvent, col: Issue["status"]) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDragOverCol(col); };
  const onDragLeave = () => { setDragOverCol(null); };
  const onDrop = (col: Issue["status"]) => {
    const id = dragItemId.current; dragItemId.current = null; setDragOverCol(null);
    if (id === null) return;
    const issue = issues.find((i) => i.id === id);
    if (!issue || issue.status === col) return;
    void handleStatusChange(id, col);
  };
  const onDragEnd = () => { dragItemId.current = null; setDragOverCol(null); };

  const allCols: { key: Issue["status"]; label: string }[] = [
    { key: "open", label: "To Do" }, { key: "in_progress", label: "Ongoing" }, { key: "closed", label: "Done" },
  ];
  const boardColumns = statusTab === "all" ? allCols : allCols.filter((c) => c.key === statusTab);
  const grouped = boardColumns.map((col) => ({ ...col, items: issues.filter((i) => i.status === col.key) }));

  return (
    <div className="home">
      {error && <div className="alert alert--error" style={{ margin: "12px 16px 0" }}>{error}</div>}

      <div className="home__layout">
        <aside className="home__sidebar">
          <div className="home__sidebar-head">
            <span className="home__sidebar-label">Projects</span>
            <div className="home__tabs">
              {STATUS_TABS.map((t) => (
                <button key={t.key} type="button" className={`home__tab${statusTab === t.key ? " home__tab--active" : ""}`} onClick={() => setStatusTab(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="home__project-list">
            {loading && <p className="home__muted">Loading...</p>}
            {!loading && projects.length === 0 && <p className="home__muted">No projects yet.</p>}
            {projects.map((p) => (
              <button key={p.id} type="button" className={`home__project-item${selectedId === p.id ? " home__project-item--active" : ""}`} onClick={() => { setSelectedId(p.id); setViewingIssue(null); }}>
                {p.title}
              </button>
            ))}
          </div>

          <Link to="/projects/new" className="home__add-project">+ New Project</Link>
        </aside>

        <main className="home__content">
          {!selectedProject ? (
            <div className="empty" style={{ flex: 1 }}>
              <div className="empty__icon">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
                </svg>
              </div>
              <h2 className="empty__title">No project selected</h2>
              <p className="empty__desc">Select a project or create a new one to get started.</p>
            </div>
          ) : viewingIssue ? (
            <div>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setViewingIssue(null)} style={{ marginBottom: 12 }}>
                ← Back to board
              </button>
              <div className="home__issue-detail-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                  <h2 style={{ fontSize: 16 }}>{viewingIssue.title}</h2>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={() => openEditDrawer(viewingIssue)}>Edit</button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => void handleDeleteIssue(viewingIssue.id)}>Delete</button>
                  </div>
                </div>
                <div className="detail-grid" style={{ marginBottom: 16 }}>
                  <div className="detail-item"><div className="detail-item__label">Status</div><div className="detail-item__value"><span className={`badge badge--${viewingIssue.status}`}>{statusLabel(viewingIssue.status)}</span></div></div>
                  <div className="detail-item"><div className="detail-item__label">Priority</div><div className="detail-item__value"><span className={`badge badge--${viewingIssue.priority}`}>{priorityLabel(viewingIssue.priority)}</span></div></div>
                  <div className="detail-item"><div className="detail-item__label">Assignee</div><div className="detail-item__value">{viewingIssue.assignee_name ?? "Unassigned"}</div></div>
                  <div className="detail-item"><div className="detail-item__label">ID</div><div className="detail-item__value">#{viewingIssue.id}</div></div>
                </div>
                {viewingIssue.description && (
                  <div style={{ fontSize: 13, lineHeight: 1.6, color: "var(--c-text)", whiteSpace: "pre-wrap", marginBottom: 16, padding: "12px", background: "var(--c-bg-alt)", borderRadius: "var(--radius)", border: "1px solid var(--c-border)" }}>
                    {viewingIssue.description}
                  </div>
                )}
                <IssueComments issueId={viewingIssue.id} projectOwnerId={selectedProject.created_by} />
              </div>
            </div>
          ) : (
            <div>
              <div className="home__board-header">
                <div>
                  <Link to={`/projects/${selectedProject.id}`} style={{ color: "var(--c-text-strong)" }}>
                    <h2 style={{ fontSize: 16 }}>{selectedProject.title}</h2>
                  </Link>
                  {selectedProject.description && <p style={{ fontSize: 12, color: "var(--c-text-muted)", marginTop: 2 }}>{selectedProject.description}</p>}
                </div>
                <button type="button" className="btn btn--primary btn--sm" onClick={openCreateDrawer}>+ New Issue</button>
              </div>

              {issuesLoading ? (
                <p className="home__muted">Loading issues...</p>
              ) : (
                <div className={`board${grouped.length === 1 ? " board--single" : ""}`}>
                  {grouped.map((col) => (
                    <div key={col.key} className={`board__col${dragOverCol === col.key ? " board__col--dragover" : ""}`} onDragOver={(e) => onDragOver(e, col.key)} onDragLeave={onDragLeave} onDrop={() => onDrop(col.key)}>
                      <div className="board__col-head">
                        <span className="board__col-title">{col.label}</span>
                        <span className="board__col-count">{col.items.length}</span>
                      </div>
                      {col.items.length === 0 ? (
                        <div className="board__empty">{dragOverCol === col.key ? "Drop here" : "No issues"}</div>
                      ) : col.items.map((issue) => (
                        <div key={issue.id} className="board__card" draggable onDragStart={() => onDragStart(issue.id)} onDragEnd={onDragEnd} onClick={() => setViewingIssue(issue)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") setViewingIssue(issue); }}>
                          <div className="board__card-title">{issue.title}</div>
                          <div className="board__card-meta">
                            <span className={`badge badge--${issue.priority}`}>{priorityLabel(issue.priority)}</span>
                            {issue.assignee_name && <span>{issue.assignee_name}</span>}
                            <span style={{ marginLeft: "auto" }}>#{issue.id}</span>
                          </div>
                        </div>
                      ))}
                      <button type="button" className="board__add-btn" onClick={openCreateDrawer}>+ Add</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {drawerOpen && selectedProject && (
        <IssueDrawer
          issue={drawerMode === "edit" ? editingIssue : null}
          members={selectedProject.members}
          onClose={() => { setDrawerOpen(false); setEditingIssue(null); }}
          onSubmit={async (data) => {
            if (drawerMode === "edit" && editingIssue) {
              await handleUpdateIssue(editingIssue.id, data);
            } else {
              await handleCreateIssue({ title: data.title ?? "", description: data.description ?? "", assignee_id: data.assignee_id ?? "", status: data.status, priority: data.priority });
            }
          }}
          onDelete={drawerMode === "edit" && editingIssue ? () => handleDeleteIssue(editingIssue.id) : undefined}
        />
      )}
    </div>
  );
};

export default Dashboard;
