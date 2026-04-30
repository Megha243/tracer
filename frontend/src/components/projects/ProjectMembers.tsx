import { useCallback, useEffect, useState } from "react";
import type { ProjectMember, ProjectInvitation } from "../../types/project";
import {
  inviteProjectMember,
  listPendingInvitations,
  revokeInvitation,
} from "../../api/projects";

type Props = {
  projectId: number;
  members: ProjectMember[];
  isOwner: boolean;
  onRemoveMember: (memberId: string) => Promise<void>;
};

const PAGE_SIZE = 10;

const ProjectMembers = ({
  projectId,
  members,
  isOwner,
  onRemoveMember,
}: Props) => {
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Pagination for members
  const [memberPage, setMemberPage] = useState(0);
  const totalMemberPages = Math.ceil(members.length / PAGE_SIZE);
  const pagedMembers = members.slice(
    memberPage * PAGE_SIZE,
    (memberPage + 1) * PAGE_SIZE,
  );

  // Pending invitations
  const [invitations, setInvitations] = useState<ProjectInvitation[]>([]);
  const [invPage, setInvPage] = useState(0);
  const [invHasMore, setInvHasMore] = useState(false);
  const [revoking, setRevoking] = useState<number | null>(null);

  const fetchInvitations = useCallback(
    async (page: number) => {
      try {
        const data = await listPendingInvitations(
          projectId,
          page * PAGE_SIZE,
          PAGE_SIZE + 1,
        );
        setInvHasMore(data.length > PAGE_SIZE);
        setInvitations(data.slice(0, PAGE_SIZE));
      } catch {
        // silently ignore
      }
    },
    [projectId],
  );

  useEffect(() => {
    if (isOwner) {
      void fetchInvitations(invPage);
    }
  }, [isOwner, invPage, fetchInvitations]);

  const handleInvite = async () => {
    if (!email.trim()) return;
    setAdding(true);
    setError(null);
    setSuccess(null);
    try {
      await inviteProjectMember(projectId, email.trim());
      setEmail("");
      setSuccess(`Invitation sent to ${email.trim()}`);
      void fetchInvitations(invPage);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ?? "Failed to send invitation.";
      setError(msg);
    } finally {
      setAdding(false);
    }
  };

  const handleRevoke = async (invitationId: number) => {
    setRevoking(invitationId);
    try {
      await revokeInvitation(projectId, invitationId);
      void fetchInvitations(invPage);
    } catch {
      setError("Failed to revoke invitation.");
    } finally {
      setRevoking(null);
    }
  };

  return (
    <div>
      <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600, color: "var(--c-text-strong)" }}>Members</h2>

      {isOwner && (
        <div className="add-member-row">
          <input
            className="input"
            type="email"
            placeholder="Invite by email address..."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleInvite();
            }}
          />
          <button
            type="button"
            className="proj-btn"
            disabled={!email.trim() || adding}
            onClick={() => void handleInvite()}
          >
            {adding ? "Sending..." : "Send Invitation"}
          </button>
        </div>
      )}

      {error && (
        <div className="proj-alert" role="alert" style={{ marginBottom: 12 }}>
          <span>{error}</span>
          <button
            type="button"
            style={{ marginLeft: 8, background: "none", border: "none", cursor: "pointer" }}
            onClick={() => setError(null)}
          >
            ✕
          </button>
        </div>
      )}

      {success && (
        <div
          className="proj-alert"
          role="status"
          style={{ marginBottom: 12, background: "var(--success-bg, #d4edda)", color: "var(--success-text, #155724)" }}
        >
          <span>{success}</span>
          <button
            type="button"
            style={{ marginLeft: 8, background: "none", border: "none", cursor: "pointer" }}
            onClick={() => setSuccess(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* Members list */}
      <div className="proj-members-list">
        {pagedMembers.map((m) => (
          <div key={m.user_id} className="proj-member-row">
            <div className="proj-member-avatar">
              {(m.username ?? "?").charAt(0).toUpperCase()}
            </div>
            <div className="proj-member-info">
              <div className="proj-member-name">
                {m.username ?? "Unknown"}
                {m.is_owner && (
                  <span
                    className="proj-owner-tag"
                    style={{
                      marginLeft: 8,
                      fontSize: 11,
                      padding: "2px 6px",
                      borderRadius: 4,
                      background: "var(--accent, #4f46e5)",
                      color: "#fff",
                      fontWeight: 600,
                    }}
                  >
                    Owner
                  </span>
                )}
              </div>
              <div
                className="proj-member-email"
                style={{ fontSize: 12, color: "var(--text-soft)" }}
              >
                Joined {new Date(m.added_at).toLocaleDateString()}
              </div>
            </div>
            {isOwner && !m.is_owner && (
              <button
                type="button"
                className="proj-btn proj-btn--danger proj-btn--sm"
                onClick={() => void onRemoveMember(m.user_id)}
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Members pagination */}
      {totalMemberPages > 1 && (
        <div className="proj-pagination" style={{ margin: "12px 0", display: "flex", gap: 8, alignItems: "center" }}>
          <button
            type="button"
            className="proj-btn proj-btn--sm"
            disabled={memberPage === 0}
            onClick={() => setMemberPage((p) => p - 1)}
          >
            ← Prev
          </button>
          <span style={{ fontSize: 13 }}>
            Page {memberPage + 1} of {totalMemberPages}
          </span>
          <button
            type="button"
            className="proj-btn proj-btn--sm"
            disabled={memberPage >= totalMemberPages - 1}
            onClick={() => setMemberPage((p) => p + 1)}
          >
            Next →
          </button>
        </div>
      )}

      {/* Pending Invitations */}
      {isOwner && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 16, color: "var(--text-soft)" }}>
            Pending Invitations
          </h3>
          {invitations.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-soft)" }}>
              No pending invitations.
            </p>
          ) : (
            <>
              <div className="proj-members-list">
                {invitations.map((inv) => (
                  <div key={inv.id} className="proj-member-row">
                    <div
                      className="proj-member-avatar"
                      style={{ background: "var(--warning-bg, #fff3cd)", color: "var(--warning-text, #856404)" }}
                    >
                      ✉
                    </div>
                    <div className="proj-member-info">
                      <div className="proj-member-name">{inv.invitee_email}</div>
                      <div
                        className="proj-member-email"
                        style={{ fontSize: 12, color: "var(--text-soft)" }}
                      >
                        Invited {new Date(inv.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="proj-btn proj-btn--danger proj-btn--sm"
                      disabled={revoking === inv.id}
                      onClick={() => void handleRevoke(inv.id)}
                    >
                      {revoking === inv.id ? "Revoking..." : "Revoke"}
                    </button>
                  </div>
                ))}
              </div>

              {/* Invitations pagination */}
              <div className="proj-pagination" style={{ margin: "12px 0", display: "flex", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  className="proj-btn proj-btn--sm"
                  disabled={invPage === 0}
                  onClick={() => setInvPage((p) => p - 1)}
                >
                  ← Prev
                </button>
                <span style={{ fontSize: 13 }}>Page {invPage + 1}</span>
                <button
                  type="button"
                  className="proj-btn proj-btn--sm"
                  disabled={!invHasMore}
                  onClick={() => setInvPage((p) => p + 1)}
                >
                  Next →
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default ProjectMembers;
