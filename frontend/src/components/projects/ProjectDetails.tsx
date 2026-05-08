import type { Project } from "../../types/project";

const formatDate = (iso: string) => {
  const normalized = iso.endsWith("Z") || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : iso + "Z";
  return new Date(normalized).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const ProjectDetails = ({ project }: { project: Project }) => {
  return (
    <div>
      <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600, color: "var(--c-text-strong)" }}>Project Details</h2>
      <div className="detail-grid">
        <div className="detail-item">
          <div className="detail-item__label">Title</div>
          <div className="detail-item__value">{project.title}</div>
        </div>
        <div className="detail-item">
          <div className="detail-item__label">ID</div>
          <div className="detail-item__value" style={{ fontFamily: "var(--font-mono)" }}>#{project.id}</div>
        </div>
        <div className="detail-item">
          <div className="detail-item__label">Issues</div>
          <div className="detail-item__value">{project.issue_count}</div>
        </div>
        <div className="detail-item">
          <div className="detail-item__label">Members</div>
          <div className="detail-item__value">{project.members.length}</div>
        </div>
        <div className="detail-item">
          <div className="detail-item__label">Created</div>
          <div className="detail-item__value">{formatDate(project.created_at)}</div>
        </div>
        <div className="detail-item">
          <div className="detail-item__label">Updated</div>
          <div className="detail-item__value">{formatDate(project.updated_at)}</div>
        </div>
        {project.description && (
          <div className="detail-item" style={{ gridColumn: "1 / -1" }}>
            <div className="detail-item__label">Description</div>
            <div className="detail-item__value" style={{ whiteSpace: "pre-wrap" }}>{project.description}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectDetails;
