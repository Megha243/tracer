import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { acceptInvitation } from "../api/projects";

const AcceptInvitation = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");
  const [projectId, setProjectId] = useState<number | null>(null);

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid invitation link — no token provided.");
      return;
    }

    acceptInvitation(token)
      .then((inv) => {
        setStatus("success");
        setMessage(`You have been added to the project "${inv.project_title ?? ""}".`);
        setProjectId(inv.project_id);
      })
      .catch((err: unknown) => {
        setStatus("error");
        const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? "Failed to accept invitation. The link may be expired or revoked.";
        setMessage(detail);
      });
  }, [token]);

  return (
    <div className="auth">
      <div className="auth__card" style={{ textAlign: "center" }}>
        {status === "loading" && (
          <>
            <h2 className="auth__title">Accepting Invitation...</h2>
            <p className="auth__subtitle">Please wait.</p>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
              <span className="auth__spinner" style={{ width: 24, height: 24, borderWidth: 3, borderColor: "var(--c-border-strong)", borderTopColor: "var(--c-primary)" }} />
            </div>
          </>
        )}
        {status === "success" && (
          <>
            <h2 className="auth__title" style={{ color: "var(--c-success)" }}>Invitation Accepted</h2>
            <p style={{ marginBottom: 20, color: "var(--c-text)" }}>{message}</p>
            {projectId && (
              <button type="button" className="btn btn--primary" onClick={() => navigate(`/projects/${projectId}`)}>Go to Project</button>
            )}
          </>
        )}
        {status === "error" && (
          <>
            <h2 className="auth__title" style={{ color: "var(--c-danger)" }}>Invitation Failed</h2>
            <p style={{ marginBottom: 20, color: "var(--c-text)" }}>{message}</p>
            <button type="button" className="btn btn--primary" onClick={() => navigate("/")}>Go to Dashboard</button>
          </>
        )}
      </div>
    </div>
  );
};

export default AcceptInvitation;
