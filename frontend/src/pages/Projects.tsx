import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { listProjects } from "../api/projects";
import type { Project } from "../types/project";
import "./projects.css";

const PAGE_SIZE = 10;

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const statusLabel = (s: string) =>
  s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);

const Projects = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    listProjects()
      .then((data) => {
        if (!alive) return;
        setProjects(data);
      })
      .catch(() => {
        if (!alive) return;
        setError("Failed to load projects.");
      })
      .finally(() => {
        if (!alive) return;
        setLoading(false);
      });

    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return projects;
    const q = search.toLowerCase();
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.key.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q),
    );
  }, [projects, search]);

  const paged = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => { setPage(0); }, [search]);

  return (
    <main className="proj-page">
      <section className="proj-hero proj-panel">
        <div className="proj-hero-copy">
          <p className="proj-kicker">Projects</p>
          <h1 className="proj-title">All Projects</h1>
          <p className="proj-subtitle">
            Manage your projects, view progress, and collaborate with your team.
          </p>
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
          <button
            type="button"
            className="proj-btn proj-btn--ghost"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      )}

      {loading && !error && (
        <div className="proj-info">Loading projects...</div>
      )}

      {!loading && !error && (
        <section className="proj-panel">
          <div className="proj-search-bar">
            <input
              className="proj-input"
              type="search"
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {filtered.length === 0 ? (
            <div className="proj-empty">
              <h2>No projects found</h2>
              <p>
                {projects.length === 0
                  ? "Create your first project to get started."
                  : "Try adjusting your search terms."}
              </p>
            </div>
          ) : (
            <>
              <div className="proj-table-wrap">
                <table className="proj-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Key</th>
                      <th>Status</th>
                      <th>Members</th>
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
                            {p.name}
                          </span>
                        </td>
                        <td>
                          <code style={{ fontSize: 13 }}>{p.key}</code>
                        </td>
                        <td>
                          <span className={`proj-badge proj-badge--${p.status}`}>
                            {statusLabel(p.status)}
                          </span>
                        </td>
                        <td>{p.members.length}</td>
                        <td>{formatDate(p.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="proj-pager">
                  <span className="proj-pager-range">
                    Page {page + 1} of {totalPages}
                  </span>
                  <div className="proj-pager-actions">
                    <button
                      type="button"
                      className="proj-btn proj-btn--ghost proj-btn--sm"
                      disabled={page === 0}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="proj-btn proj-btn--ghost proj-btn--sm"
                      disabled={page >= totalPages - 1}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
};

export default Projects;
