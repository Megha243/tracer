import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import * as authApi from "../api/auth";
import { useAuth } from "../auth/useAuth";
import { extractErrorMessage } from "../utils/errors";

type Status = "verifying" | "success" | "error" | "no-token";

const attemptedTokens = new Set<string>();

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const { refresh } = useAuth();

  const [status, setStatus] = useState<Status>(() => {
    if (!token) return "no-token";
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
        setErrorMessage(extractErrorMessage(err, "Could not verify your email. The link may have expired or already been used."));
        return;
      }
      setStatus("success");
      try { await refresh(); } catch { /* cookies set, useAuthInit picks up */ }
      setTimeout(() => { navigate("/", { replace: true }); }, 1500);
    };

    verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <main className="auth">
      <section className="auth__card">
        <p className="auth__brand">Tracer</p>

        {status === "verifying" && (
          <>
            <h1 className="auth__title">Verifying your email</h1>
            <p className="auth__subtitle">Please wait while we confirm your email address...</p>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
              <span className="auth__spinner" aria-label="Verifying" style={{ width: 24, height: 24, borderWidth: 3 }} />
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <h1 className="auth__title">Email verified</h1>
            <div className="alert alert--success" role="status">Your email has been verified. Redirecting to dashboard...</div>
            <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
              <span className="auth__spinner" aria-label="Redirecting" style={{ width: 20, height: 20, borderWidth: 2, borderColor: "rgba(22,163,74,0.3)", borderTopColor: "#16a34a" }} />
            </div>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="auth__title">Verification failed</h1>
            <div className="alert alert--error" role="alert">{errorMessage}</div>
            <p className="auth__footer">
              <Link to="/login" className="auth__link">Back to sign in</Link>
            </p>
          </>
        )}

        {status === "no-token" && (
          <>
            <h1 className="auth__title">Invalid link</h1>
            <p className="auth__subtitle">This verification link is missing a token. Please check the link in your email or request a new one.</p>
            <p className="auth__footer">
              <Link to="/login" className="auth__link">Back to sign in</Link>
            </p>
          </>
        )}
      </section>
    </main>
  );
};

export default VerifyEmail;
