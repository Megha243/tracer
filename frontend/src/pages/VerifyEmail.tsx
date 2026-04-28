import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import * as authApi from "../api/auth";
import { useAuth } from "../auth/useAuth";
import { extractErrorMessage } from "../utils/errors";
import "./auth.css";

type Status = "verifying" | "success" | "error" | "no-token";

// Module-level set: survives component unmount/remount caused by auth state
// changes (useAuthInit flips "loading" → "anonymous" → Shell re-renders →
// VerifyEmail unmounts and remounts with a fresh ref).
const attemptedTokens = new Set<string>();

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const { refresh } = useAuth();

  const [status, setStatus] = useState<Status>(() => {
    if (!token) return "no-token";
    // If we already fired the API call for this token, don't show "verifying"
    // again on remount — stay on success (the first call handled it).
    if (attemptedTokens.has(token)) return "success";
    return "verifying";
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token || attemptedTokens.has(token)) return;
    attemptedTokens.add(token);

    const verify = async () => {
      try {
        await authApi.verifyEmail(token);
      } catch (err) {
        setStatus("error");
        setErrorMessage(
          extractErrorMessage(
            err,
            "Could not verify your email. The link may have expired or already been used.",
          ),
        );
        return;
      }

      setStatus("success");

      try {
        await refresh();
      } catch {
        // Swallow — cookies are set, useAuthInit will pick them up
      }

      setTimeout(() => {
        navigate("/", { replace: true });
      }, 1500);
    };

    verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="auth-brand">Tracer</p>

        {status === "verifying" && (
          <>
            <h1 className="auth-title">Verifying your email</h1>
            <p className="auth-subtitle">
              Please wait while we confirm your email address...
            </p>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
              <span className="auth-spinner" aria-label="Verifying" style={{ width: 24, height: 24, borderWidth: 3 }} />
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <h1 className="auth-title">Email verified</h1>
            <div className="auth-alert auth-alert--success" role="status">
              Your email has been verified. Redirecting to dashboard...
            </div>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
              <span className="auth-spinner" aria-label="Redirecting" style={{ width: 20, height: 20, borderWidth: 2, borderColor: "rgba(22,163,74,0.3)", borderTopColor: "#16a34a" }} />
            </div>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="auth-title">Verification failed</h1>
            <div className="auth-alert" role="alert">
              {errorMessage}
            </div>
            <p className="auth-footer">
              <Link to="/login" className="auth-link">
                Back to sign in
              </Link>
            </p>
          </>
        )}

        {status === "no-token" && (
          <>
            <h1 className="auth-title">Invalid link</h1>
            <p className="auth-subtitle">
              This verification link is missing a token. Please check the link in
              your email or request a new one.
            </p>
            <p className="auth-footer">
              <Link to="/login" className="auth-link">
                Back to sign in
              </Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
};

export default VerifyEmail;
