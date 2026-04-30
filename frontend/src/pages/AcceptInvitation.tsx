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
        const detail =
          (err as { response?: { data?: { detail?: string } } })?.response?.data
            ?.detail ?? "Failed to accept invitation. The link may be expired or revoked.";
        setMessage(detail);
      });
  }, [token]);

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "60vh",
        padding: 24,
      }}
    >
      <div
        style={{
          maxWidth: 480,
          width: "100%",
          background: "var(--card-bg, #fff)",
          borderRadius: 12,
          padding: 32,
          boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
          textAlign: "center",
        }}
      >
        {status === "loading" && (
          <>
            <h2 style={{ marginBottom: 12 }}>Accepting Invitation...</h2>
            <p style={{ color: "var(--text-soft)" }}>Please wait.</p>
          </>
        )}
        {status === "success" && (
          <>
            <h2 style={{ marginBottom: 12, color: "var(--success-text, #155724)" }}>
              ✓ Invitation Accepted
            </h2>
            <p style={{ marginBottom: 20 }}>{message}</p>
            {projectId && (
              <button
                type="button"
                className="proj-btn"
                onClick={() => navigate(`/projects/${projectId}`)}
              >
                Go to Project
              </button>
            )}
          </>
        )}
        {status === "error" && (
          <>
            <h2 style={{ marginBottom: 12, color: "var(--danger, #dc3545)" }}>
              Invitation Failed
            </h2>
            <p style={{ marginBottom: 20 }}>{message}</p>
            <button
              type="button"
              className="proj-btn"
              onClick={() => navigate("/")}
            >
              Go to Dashboard
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default AcceptInvitation;
