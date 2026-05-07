import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useProjects, useTogglePin } from "../hooks/useProjectQueries";
import { TableRowSkeleton } from "../components/Skeleton";

const PAGE_SIZE = 10;

const formatDate = (iso: string) => {
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : iso + "Z";
  return new Date(normalized).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const Projects = () => {
  const navigate = useNavigate();
  const { data: projects = [], isLoading: loading, error } = useProjects();
  const togglePin = useTogglePin();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let list = projects;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p) => p.title.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      return b.id - a.id;
    });
  }, [projects, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="page">
      <div className="page__header">
        <div className="page__header-left">
          <p className="page__desc">All your team projects</p>
        </div>
        <Link to="/projects/new" className="btn btn--primary">+ New Project</Link>
      </div>

      {error && <div className="alert alert--error" style={{ marginBottom: 12 }}>Could not load projects.</div>}

      <div className="card">
        <div className="toolbar">
          <input
            className="input" type="search" placeholder="Search projects..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        {loading ? (
          <TableRowSkeleton rows={5} />
        ) : filtered.length === 0 ? (
          <div className="empty">
            <p className="empty__desc">
              {projects.length === 0 ? (
                <>No projects yet. <Link to="/projects/new" className="auth__link">Create your first project</Link></>
              ) : (
                <>No projects match &quot;{search}&quot;</>
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}></th>
                    <th>Name</th>
                    <th>Members</th>
                    <th>Issues</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((p) => (
                    <tr key={p.id} onClick={() => navigate(`/projects/${p.id}`)}>
                      <td style={{ textAlign: "center", padding: "0 4px" }}>
                        <button
                          type="button"
                          className={`home__pin-btn${p.is_pinned ? " home__pin-btn--active" : ""}`}
                          style={{ opacity: p.is_pinned ? 1 : undefined }}
                          title={p.is_pinned ? "Unpin project" : "Pin project"}
                          onClick={(e) => { e.stopPropagation(); togglePin.mutate({ projectId: p.id, pinned: p.is_pinned }); }}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill={p.is_pinned ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.27 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z"/>
                          </svg>
                        </button>
                      </td>
                      <td><span className="table-link">{p.title}</span></td>
                      <td>{p.members.length}</td>
                      <td>{p.issue_count}</td>
                      <td>{formatDate(p.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="pagination" style={{ padding: "12px 16px" }}>
                <button type="button" className="btn btn--secondary btn--sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <span>Page {page} of {totalPages}</span>
                <button type="button" className="btn btn--secondary btn--sm" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Projects;
