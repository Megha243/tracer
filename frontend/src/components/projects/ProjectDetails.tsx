import type { Project } from "../../types/project";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const ProjectDetails = ({ project }: { project: Project }) => {
  return (
    <div>
      <h2 style={{ margin: "0 0 16px", fontSize: 20 }}>Project Details</h2>
      <div className="proj-details-grid">
        <dl className="proj-detail-card">
          <dt>Title</dt>
          <dd>{project.title}</dd>
        </dl>
        <dl className="proj-detail-card">
          <dt>ID</dt>
          <dd>#{project.id}</dd>
        </dl>
        <dl className="proj-detail-card">
          <dt>Issues</dt>
          <dd>{project.issue_count}</dd>
        </dl>
        <dl className="proj-detail-card">
          <dt>Members</dt>
          <dd>{project.members.length}</dd>
        </dl>
        <dl className="proj-detail-card">
          <dt>Created</dt>
          <dd>{formatDate(project.created_at)}</dd>
        </dl>
        <dl className="proj-detail-card">
          <dt>Updated</dt>
          <dd>{formatDate(project.updated_at)}</dd>
        </dl>
        {project.description && (
          <dl className="proj-detail-card" style={{ gridColumn: "1 / -1" }}>
            <dt>Description</dt>
            <dd style={{ whiteSpace: "pre-wrap" }}>{project.description}</dd>
          </dl>
        )}
      </div>
    </div>
  );
};

export default ProjectDetails;
