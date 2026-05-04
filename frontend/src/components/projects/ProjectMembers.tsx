import { useCallback, useEffect, useState } from "react";
import type { ProjectMember, ProjectInvitation } from "../../types/project";
import {
  inviteProjectMember,
  listPendingInvitations,
  revokeInvitation,
} from "../../api/projects";
import ConfirmDialog from "../ConfirmDialog";
import { useToast } from "../toast";

type Props = {
  projectId: number;
  members: ProjectMember[];
  isOwner: boolean;
  onRemoveMember: (memberId: string) => Promise<void>;
};

const PAGE_SIZE = 10;

const ProjectMembers = ({ projectId, members, isOwner, onRemoveMember }: Props) => {
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { addToast } = useToast();

  const [memberPage, setMemberPage] = useState(0);
  const totalMemberPages = Math.ceil(members.length / PAGE_SIZE);
  const pagedMembers = members.slice(memberPage * PAGE_SIZE, (memberPage + 1) * PAGE_SIZE);

  const [invitations, setInvitations] = useState<ProjectInvitation[]>([]);
  const [invPage, setInvPage] = useState(0);
  const [invHasMore, setInvHasMore] = useState(false);
  const [revoking, setRevoking] = useState<number | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<number | null>(null);
  const [confirmRemoveUserId, setConfirmRemoveUserId] = useState<string | null>(null);

  const fetchInvitations = useCallback(async (page: number) => {
    try {
      const data = await listPendingInvitations(projectId, page * PAGE_SIZE, PAGE_SIZE + 1);
      setInvHasMore(data.length > PAGE_SIZE);
      setInvitations(data.slice(0, PAGE_SIZE));
    } catch { /* silently ignore */ }
  }, [projectId]);

  useEffect(() => {
    if (isOwner) void fetchInvitations(invPage);
  }, [isOwner, invPage, fetchInvitations]);

  const handleInvite = async () => {
    if (!email.trim()) return;
    setAdding(true); setError(null); setSuccess(null);
    try {
      await inviteProjectMember(projectId, email.trim());
      setEmail("");
      setSuccess(`Invitation sent to ${email.trim()}`);
      addToast("success", `Invitation sent to ${email.trim()}`);
      void fetchInvitations(invPage);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? "Failed to send invitation.";
      setError(msg);
    } finally { setAdding(false); }
  };

  const handleRevoke = async (invitationId: number) => {
    setRevoking(invitationId);
    try {
      await revokeInvitation(projectId, invitationId);
      addToast("success", "Invitation revoked.");
      void fetchInvitations(invPage);
    } catch { setError("Failed to revoke invitation."); }
    finally { setRevoking(null); setConfirmRevokeId(null); }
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
            onKeyDown={(e) => { if (e.key === "Enter") void handleInvite(); }}
          />
          <button type="button" className="btn btn--primary" disabled={!email.trim() || adding} onClick={() => void handleInvite()}>
            {adding ? "Sending..." : "Send Invitation"}
          </button>
        </div>
      )}

      {error && (
        <div className="alert alert--error" role="alert" style={{ marginBottom: 12 }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {success && (
        <div className="alert alert--success" role="status" style={{ marginBottom: 12 }}>
          <span style={{ flex: 1 }}>{success}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSuccess(null)}>Dismiss</button>
        </div>
      )}

      {/* Members list */}
      <div className="members-list">
        {pagedMembers.map((m) => (
          <div key={m.user_id} className="member-row">
            <div className="member-avatar">{(m.username ?? "?").charAt(0).toUpperCase()}</div>
            <div className="member-info">
              <div className="member-name">
                {m.username ?? "Unknown"}
                {m.is_owner && (
                  <span className="badge badge--primary" style={{ marginLeft: 8 }}>Owner</span>
                )}
              </div>
              <div className="member-email">Joined {new Date(m.added_at).toLocaleDateString()}</div>
            </div>
            <span />
            {isOwner && !m.is_owner && (
              <button type="button" className="btn btn--danger btn--sm" onClick={() => setConfirmRemoveUserId(m.user_id)}>Remove</button>
            )}
          </div>
        ))}
      </div>

      {/* Members pagination */}
      {totalMemberPages > 1 && (
        <div style={{ margin: "12px 0", display: "flex", gap: 8, alignItems: "center" }}>
          <button type="button" className="btn btn--secondary btn--sm" disabled={memberPage === 0} onClick={() => setMemberPage((p) => p - 1)}>Prev</button>
          <span style={{ fontSize: 13, color: "var(--c-text-muted)" }}>Page {memberPage + 1} of {totalMemberPages}</span>
          <button type="button" className="btn btn--secondary btn--sm" disabled={memberPage >= totalMemberPages - 1} onClick={() => setMemberPage((p) => p + 1)}>Next</button>
        </div>
      )}

      {/* Pending Invitations */}
      {isOwner && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 600, color: "var(--c-text-muted)" }}>Pending Invitations</h3>
          {invitations.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>No pending invitations.</p>
          ) : (
            <>
              <div className="members-list">
                {invitations.map((inv) => (
                  <div key={inv.id} className="member-row">
                    <div className="member-avatar" style={{ background: "var(--c-warning-soft)", color: "var(--c-warning)" }}>&#9993;</div>
                    <div className="member-info">
                      <div className="member-name">{inv.invitee_email}</div>
                      <div className="member-email">Invited {new Date(inv.created_at).toLocaleDateString()}</div>
                    </div>
                    <span />
                    <button type="button" className="btn btn--danger btn--sm" disabled={revoking === inv.id} onClick={() => setConfirmRevokeId(inv.id)}>
                      {revoking === inv.id ? "Revoking..." : "Revoke"}
                    </button>
                  </div>
                ))}
              </div>

              <div style={{ margin: "12px 0", display: "flex", gap: 8, alignItems: "center" }}>
                <button type="button" className="btn btn--secondary btn--sm" disabled={invPage === 0} onClick={() => setInvPage((p) => p - 1)}>Prev</button>
                <span style={{ fontSize: 13, color: "var(--c-text-muted)" }}>Page {invPage + 1}</span>
                <button type="button" className="btn btn--secondary btn--sm" disabled={!invHasMore} onClick={() => setInvPage((p) => p + 1)}>Next</button>
              </div>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmRevokeId != null}
        title="Revoke Invitation"
        message="Are you sure you want to revoke this invitation?"
        confirmLabel="Revoke"
        variant="warning"
        onConfirm={() => confirmRevokeId != null ? void handleRevoke(confirmRevokeId) : undefined}
        onCancel={() => setConfirmRevokeId(null)}
      />

      <ConfirmDialog
        open={confirmRemoveUserId != null}
        title="Remove Member"
        message="Are you sure you want to remove this member from the project? They will lose access to all project issues."
        confirmLabel="Remove"
        variant="danger"
        onConfirm={() => {
          if (confirmRemoveUserId != null) {
            void onRemoveMember(confirmRemoveUserId)
              .then(() => setConfirmRemoveUserId(null))
              .catch(() => { addToast("error", "Failed to remove member."); setConfirmRemoveUserId(null); });
          }
        }}
        onCancel={() => setConfirmRemoveUserId(null)}
      />
    </div>
  );
};

export default ProjectMembers;
