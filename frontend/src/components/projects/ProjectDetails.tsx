import type { Project } from "../../types/project";

type Props = {
  project: Project;
};

const formatDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusLabel = (s: string) =>
  s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);

const ProjectDetails = ({ project }: Props) => {
  return (
    <div>
      <h2 style={{ margin: "0 0 16px", fontSize: 20 }}>Project Details</h2>

      <div className="proj-details-grid">
        <dl className="proj-detail-card">
          <dt>Project Name</dt>
          <dd>{project.name}</dd>
        </dl>

        <dl className="proj-detail-card">
          <dt>Project Key</dt>
          <dd><code>{project.key}</code></dd>
        </dl>

        <dl className="proj-detail-card">
          <dt>Status</dt>
          <dd>
            <span className={`proj-badge proj-badge--${project.status}`}>
              {statusLabel(project.status)}
            </span>
          </dd>
        </dl>

        <dl className="proj-detail-card">
          <dt>Created By</dt>
          <dd>{project.creator_name ?? project.created_by}</dd>
        </dl>

        <dl className="proj-detail-card">
          <dt>Created</dt>
          <dd>{formatDate(project.created_at)}</dd>
        </dl>

        <dl className="proj-detail-card">
          <dt>Last Updated</dt>
          <dd>{formatDate(project.updated_at)}</dd>
        </dl>

        <dl className="proj-detail-card" style={{ gridColumn: "1 / -1" }}>
          <dt>Description</dt>
          <dd style={{ whiteSpace: "pre-wrap" }}>
            {project.description ?? "No description provided."}
          </dd>
        </dl>

        <dl className="proj-detail-card">
          <dt>Members</dt>
          <dd>{project.members.length} member{project.members.length !== 1 ? "s" : ""}</dd>
        </dl>
      </div>
    </div>
  );
};

export default ProjectDetails;
