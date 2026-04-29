import { useState } from "react";
import type { ProjectMember } from "../../types/project";

type Props = {
  members: ProjectMember[];
  isOwner: boolean;
  onAddMember: (email: string) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
};

const ProjectMembers = ({ members, isOwner, onAddMember, onRemoveMember }: Props) => {
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!email.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await onAddMember(email.trim());
      setEmail("");
    } catch {
      setError("Failed to add member.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 16px", fontSize: 20 }}>Members</h2>

      {isOwner && (
        <div className="proj-add-member-row">
          <input
            className="proj-input"
            type="email"
            placeholder="Enter email address..."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void handleAdd(); }}
          />
          <button
            type="button"
            className="proj-btn"
            disabled={!email.trim() || adding}
            onClick={() => void handleAdd()}
          >
            {adding ? "Adding..." : "Add Member"}
          </button>
        </div>
      )}

      {error && (
        <div className="proj-alert" role="alert" style={{ marginBottom: 12 }}>
          <span>{error}</span>
        </div>
      )}

      <div className="proj-members-list">
        {members.map((m) => (
          <div key={m.id} className="proj-member-row">
            <div className="proj-member-avatar">
              {m.username.charAt(0).toUpperCase()}
            </div>
            <div className="proj-member-info">
              <div className="proj-member-name">{m.username}</div>
              <div className="proj-member-email">{m.email}</div>
            </div>
            <span className={`proj-badge${m.role === "owner" ? " proj-badge--owner" : ""}`}>
              {m.role}
            </span>
            {isOwner && m.role !== "owner" && (
              <button
                type="button"
                className="proj-btn proj-btn--danger proj-btn--sm"
                onClick={() => void onRemoveMember(m.id)}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProjectMembers;
