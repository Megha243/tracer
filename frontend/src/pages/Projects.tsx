import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { listProjects } from "../api/projects";
import type { Project } from "../types/project";

const PAGE_SIZE = 10;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

const Projects = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const data = await listProjects();
        if (alive) setProjects(data);
      } catch {
        if (alive) setError("Could not load projects.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return projects;
    const q = search.trim().toLowerCase();
    return projects.filter((p) => p.title.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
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

      {error && <div className="alert alert--error" style={{ marginBottom: 12 }}>{error}</div>}

      <div className="card">
        <div className="toolbar">
          <input
            className="input" type="search" placeholder="Search projects..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>

        {loading ? (
          <div style={{ padding: 20, fontSize: 13, color: "var(--c-text-muted)" }}>Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <p className="empty__desc">
              {projects.length === 0 ? (
                <>No projects yet. <Link to="/projects/new" className="auth__link">Create your first project</Link></>
              ) : (
                <>No projects match "{search}"</>
              )}
            </p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Members</th>
                    <th>Issues</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((p) => (
                    <tr key={p.id} onClick={() => navigate(`/projects/${p.id}`)}>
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
