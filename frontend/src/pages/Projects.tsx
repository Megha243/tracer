import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { listProjects } from "../api/projects";
import type { Project } from "../types/project";
import "./projects.css";

const PAGE_SIZE = 10;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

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
      setError(null);
      try {
        const data = await listProjects();
        if (!alive) return;
        setProjects(data);
      } catch {
        if (!alive) return;
        setError("Could not load projects.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return projects;
    const q = search.trim().toLowerCase();
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q),
    );
  }, [projects, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <main className="proj-page">
      <section className="proj-hero proj-panel">
        <div className="proj-hero-copy">
          <p className="proj-kicker">Workspace</p>
          <h1 className="proj-title">Projects</h1>
        </div>
        <div className="proj-hero-actions">
          <Link to="/projects/new" className="proj-btn">
            + New Project
          </Link>
        </div>
      </section>

      {error && (
        <div className="proj-alert" role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className="proj-panel">
        <div className="proj-toolbar">
          <input
            className="proj-input proj-toolbar-search"
            type="search"
            placeholder="Search projects..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {loading ? (
          <div className="proj-info">Loading projects...</div>
        ) : filtered.length === 0 ? (
          <div className="proj-info">
            {projects.length === 0 ? (
              <p>
                No projects yet.{" "}
                <Link to="/projects/new" className="proj-link">
                  Create your first project
                </Link>
              </p>
            ) : (
              <p>No projects match &ldquo;{search}&rdquo;</p>
            )}
          </div>
        ) : (
          <>
            <div className="proj-table-wrap">
              <table className="proj-table">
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
                    <tr
                      key={p.id}
                      className="proj-table-row-clickable"
                      onClick={() => navigate(`/projects/${p.id}`)}
                      style={{ cursor: "pointer" }}
                    >
                      <td>
                        <span className="proj-table-link">
                          {p.title}
                        </span>
                      </td>
                      <td>{p.members.length}</td>
                      <td>{p.issue_count}</td>
                      <td>{formatDate(p.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="proj-pagination">
                <button
                  type="button"
                  className="proj-btn proj-btn--ghost proj-btn--sm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="proj-pagination-info">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  className="proj-btn proj-btn--ghost proj-btn--sm"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
};

export default Projects;
