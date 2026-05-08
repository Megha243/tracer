import { useState, useRef, useMemo, useCallback, memo } from "react";
import { Link } from "react-router-dom";
import { List } from "react-window";

import { useProjects, useProjectIssues, useCreateProjectIssue, useUpdateProjectIssueOptimistic, useDeleteProjectIssue, useTogglePin } from "../hooks/useProjectQueries";
import type { Issue, IssueCreateRequest, IssueUpdateRequest } from "../types/api";
import { priorityLabel, statusLabel } from "../utils/issueEnums";
import IssueDrawer from "../components/projects/IssueDrawer";
import IssueComments from "../components/projects/IssueComments";
import { ProjectSidebarSkeleton, BoardSkeleton } from "../components/Skeleton";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/toast";

type StatusTab = "all" | "open" | "in_progress" | "closed";
const STATUS_TABS: { key: StatusTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "open", label: "To Do" },
  { key: "in_progress", label: "Ongoing" },
  { key: "closed", label: "Done" },
];

const CARD_HEIGHT = 76;

const COLUMN_KEYS: Issue["status"][] = ["open", "in_progress", "closed"];

/** Get the adjacent column key for keyboard navigation. */
function getAdjacentColumn(current: Issue["status"], direction: "left" | "right"): Issue["status"] | null {
  const idx = COLUMN_KEYS.indexOf(current);
  if (idx === -1) return null;
  const next = direction === "left" ? idx - 1 : idx + 1;
  return next >= 0 && next < COLUMN_KEYS.length ? COLUMN_KEYS[next] : null;
}

// Virtualized column card renderer
const CardRow = memo(({ index, style, data }: { index: number; style: React.CSSProperties; data: { items: Issue[]; onView: (i: Issue) => void; onDragStart: (id: number) => void; onDragEnd: () => void; onStatusChange: (id: number, status: Issue["status"]) => void } }) => {
  const issue = data.items[index];
  return (
    <div style={{ ...style, padding: "0 0 6px" }}>
      <div
        className="board__card"
        draggable
        onDragStart={() => data.onDragStart(issue.id)}
        onDragEnd={data.onDragEnd}
        onClick={() => data.onView(issue)}
        role="button"
        tabIndex={0}
        aria-label={`${issue.title} — ${issue.status}. Use left/right arrows to move between columns.`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); data.onView(issue); }
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            const next = getAdjacentColumn(issue.status, e.key === "ArrowLeft" ? "left" : "right");
            if (next) { e.preventDefault(); data.onStatusChange(issue.id, next); }
          }
        }}
      >
        <div className="board__card-title">{issue.title}</div>
        {issue.tags && issue.tags.length > 0 && (
          <div className="tag-list" style={{ marginBottom: 4 }}>
            {issue.tags.map((t) => <span key={t.id} className="tag-chip">{t.name}</span>)}
          </div>
        )}
        <div className="board__card-meta">
          <span className={`badge badge--${issue.priority}`}>{priorityLabel(issue.priority)}</span>
          {issue.assignee_name && <span>{issue.assignee_name}</span>}
          <span style={{ marginLeft: "auto" }}>#{issue.id}</span>
        </div>
      </div>
    </div>
  );
});

const Dashboard = () => {
  const { data: projects = [], isLoading: loading, error } = useProjects();
  const togglePin = useTogglePin();
  const { addToast } = useToast();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
  const [viewingIssueId, setViewingIssueId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const dragItemId = useRef<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<Issue["status"] | null>(null);

  // Sort: pinned first, then by id desc
  const sortedProjects = useMemo(
    () => [...projects].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return b.id - a.id;
    }),
    [projects],
  );

  // Auto-select first project
  const activeId = selectedId ?? (sortedProjects.length > 0 ? sortedProjects[0].id : null);
  const selectedProject = sortedProjects.find((p) => p.id === activeId) ?? null;

  const { data: issues = [], isLoading: issuesLoading } = useProjectIssues(activeId);

  // Derive viewingIssue from live data so it stays fresh after mutations
  const viewingIssue = viewingIssueId != null ? issues.find((i) => i.id === viewingIssueId) ?? null : null;

  const createMut = useCreateProjectIssue(activeId);
  const updateMut = useUpdateProjectIssueOptimistic(activeId);
  const deleteMut = useDeleteProjectIssue(activeId);

  const [dragError, setDragError] = useState<string | null>(null);

  const handleStatusChange = useCallback((issueId: number, newStatus: Issue["status"]) => {
    setDragError(null);
    updateMut.mutate(
      { issueId, data: { status: newStatus } },
      {
        onSuccess: () => addToast("success", "Issue status updated."),
        onError: (err: Error) => { setDragError(err.message || "Failed to update status. Please try again."); addToast("error", "Failed to update status."); },
      },
    );
  }, [updateMut, addToast]);

  const handleCreateIssue = async (data: IssueCreateRequest) => {
    try {
      await createMut.mutateAsync(data);
      setDrawerOpen(false);
      addToast("success", "Issue created.");
    } catch (err: unknown) {
      addToast("error", (err instanceof Error ? err.message : null) || "Failed to create issue.");
    }
  };

  const handleUpdateIssue = async (issueId: number, data: IssueUpdateRequest) => {
    try {
      await updateMut.mutateAsync({ issueId, data });
      setDrawerOpen(false); setEditingIssue(null);
      addToast("success", "Issue updated.");
    } catch (err: unknown) {
      addToast("error", (err instanceof Error ? err.message : null) || "Failed to update issue.");
    }
  };

  const handleDeleteIssue = (issueId: number) => {
    setConfirmDeleteId(issueId);
  };

  const confirmDelete = () => {
    if (confirmDeleteId == null) return;
    deleteMut.mutate(confirmDeleteId, { onSuccess: () => addToast("success", "Issue deleted.") });
    setViewingIssueId(null);
    setConfirmDeleteId(null);
  };

  const openCreateDrawer = () => { setViewingIssueId(null); setEditingIssue(null); setDrawerMode("create"); setDrawerOpen(true); };
  const openEditDrawer = (issue: Issue) => { setViewingIssueId(null); setEditingIssue(issue); setDrawerMode("edit"); setDrawerOpen(true); };

  const onViewIssue = useCallback((issue: Issue) => { setViewingIssueId(issue.id); }, []);
  const onDragStart = useCallback((id: number) => { dragItemId.current = id; }, []);
  const onDragOver = (e: React.DragEvent, col: Issue["status"]) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDragOverCol(col); };
  const onDragLeave = () => { setDragOverCol(null); };
  const onDrop = (col: Issue["status"]) => {
    const id = dragItemId.current; dragItemId.current = null; setDragOverCol(null);
    if (id === null) return;
    const issue = issues.find((i) => i.id === id);
    if (!issue || issue.status === col) return;
    handleStatusChange(id, col);
  };
  const onDragEnd = useCallback(() => { dragItemId.current = null; setDragOverCol(null); }, []);

  const allCols: { key: Issue["status"]; label: string }[] = [
    { key: "open", label: "To Do" }, { key: "in_progress", label: "Ongoing" }, { key: "closed", label: "Done" },
  ];
  const grouped = useMemo(() => {
    const cols = statusTab === "all" ? allCols : allCols.filter((c) => c.key === statusTab);
    return cols.map((col) => ({ ...col, items: issues.filter((i) => i.status === col.key) }));
  }, [statusTab, issues]);

  return (
    <div className="home">
      {error && <div className="alert alert--error" style={{ margin: "12px 16px 0" }}>Could not load projects.</div>}
      {dragError && <div className="alert alert--error" style={{ margin: "12px 16px 0" }}>{dragError}</div>}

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
            {loading && <ProjectSidebarSkeleton />}
            {!loading && sortedProjects.length === 0 && <p className="home__muted">No projects yet.</p>}
            {sortedProjects.map((p) => (
              <div key={p.id} className={`home__project-item${activeId === p.id ? " home__project-item--active" : ""}`}>
                <button type="button" className="home__project-item-label" onClick={() => { setSelectedId(p.id); setViewingIssueId(null); }}>
                  {p.title}
                </button>
                <button
                  type="button"
                  className={`home__pin-btn${p.is_pinned ? " home__pin-btn--active" : ""}`}
                  title={p.is_pinned ? "Unpin project" : "Pin project"}
                  onClick={(e) => { e.stopPropagation(); togglePin.mutate({ projectId: p.id, pinned: p.is_pinned }); }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill={p.is_pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.27 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"/>
                  </svg>
                </button>
              </div>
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
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setViewingIssueId(null)} style={{ marginBottom: 12 }}>
                ← Back to board
              </button>
              <div className="home__issue-detail-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
                  <h2 style={{ fontSize: 16 }}>{viewingIssue.title}</h2>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    <button type="button" className="btn btn--secondary btn--sm" onClick={() => openEditDrawer(viewingIssue)}>Edit</button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => handleDeleteIssue(viewingIssue.id)}>Delete</button>
                  </div>
                </div>
                <div className="detail-grid" style={{ marginBottom: 16 }}>
                  <div className="detail-item"><div className="detail-item__label">Status</div><div className="detail-item__value"><span className={`badge badge--${viewingIssue.status}`}>{statusLabel(viewingIssue.status)}</span></div></div>
                  <div className="detail-item"><div className="detail-item__label">Priority</div><div className="detail-item__value"><span className={`badge badge--${viewingIssue.priority}`}>{priorityLabel(viewingIssue.priority)}</span></div></div>
                  <div className="detail-item"><div className="detail-item__label">Assignee</div><div className="detail-item__value">{viewingIssue.assignee_name ?? "Unassigned"}</div></div>
                  <div className="detail-item"><div className="detail-item__label">ID</div><div className="detail-item__value">#{viewingIssue.id}</div></div>
                </div>
                {viewingIssue.tags && viewingIssue.tags.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: "var(--c-text-muted)", marginBottom: 6 }}>Tags</div>
                    <div className="tag-list">
                      {viewingIssue.tags.map((t) => <span key={t.id} className="tag-chip">{t.name}</span>)}
                    </div>
                  </div>
                )}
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
                <BoardSkeleton />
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
                      ) : col.items.length > 20 ? (
                        <List
                          height={Math.min(col.items.length * CARD_HEIGHT, 500)}
                          width="100%"
                          itemCount={col.items.length}
                          itemSize={CARD_HEIGHT}
                          itemData={{ items: col.items, onView: onViewIssue, onDragStart, onDragEnd, onStatusChange: handleStatusChange }}
                        >
                          {CardRow}
                        </List>
                      ) : (
                        col.items.map((issue) => (
                          <div
                            key={issue.id}
                            className="board__card"
                            draggable
                            onDragStart={() => onDragStart(issue.id)}
                            onDragEnd={onDragEnd}
                            onClick={() => setViewingIssueId(issue.id)}
                            role="button"
                            tabIndex={0}
                            aria-label={`${issue.title} — ${issue.status}. Use left/right arrows to move between columns.`}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setViewingIssueId(issue.id); }
                              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                                const next = getAdjacentColumn(issue.status, e.key === "ArrowLeft" ? "left" : "right");
                                if (next) { e.preventDefault(); handleStatusChange(issue.id, next); }
                              }
                            }}
                          >
                            <div className="board__card-title">{issue.title}</div>
                            {issue.tags && issue.tags.length > 0 && (
                              <div className="tag-list" style={{ marginBottom: 4 }}>
                                {issue.tags.map((t) => <span key={t.id} className="tag-chip">{t.name}</span>)}
                              </div>
                            )}
                            <div className="board__card-meta">
                              <span className={`badge badge--${issue.priority}`}>{priorityLabel(issue.priority)}</span>
                              {issue.assignee_name && <span>{issue.assignee_name}</span>}
                              <span style={{ marginLeft: "auto" }}>#{issue.id}</span>
                            </div>
                          </div>
                        ))
                      )}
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
          projectId={selectedProject.id}
          members={selectedProject.members}
          onClose={() => { setDrawerOpen(false); setEditingIssue(null); }}
          onSubmit={async (data) => {
            if (drawerMode === "edit" && editingIssue) {
              await handleUpdateIssue(editingIssue.id, data);
            } else {
              await handleCreateIssue({ title: data.title ?? "", description: data.description ?? "", assignee_id: data.assignee_id ?? "", status: data.status, priority: data.priority, tags: data.tags });
            }
          }}
          onDelete={drawerMode === "edit" && editingIssue ? () => handleDeleteIssue(editingIssue.id) : undefined}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteId != null}
        title="Delete Issue"
        message="Are you sure you want to delete this issue? This action cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
};

export default Dashboard;
