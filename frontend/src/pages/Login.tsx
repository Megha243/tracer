import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import * as authApi from "../api/auth";
import { useAuth } from "../auth/useAuth";
import { extractErrorMessage } from "../utils/errors";
import "./auth.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = Partial<Record<"email" | "password", string>>;

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refresh, state } = useAuth();
  const justRegistered =
    typeof location.state === "object" &&
    location.state !== null &&
    "justRegistered" in location.state &&
    location.state.justRegistered === true;

  useEffect(() => {
    if (state.status === "authenticated") {
      navigate("/", { replace: true });
    }
  }, [navigate, state.status]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const redirectTo =
    typeof location.state === "object" &&
    location.state !== null &&
    "from" in location.state &&
    typeof location.state.from === "string"
      ? location.state.from
      : "/";

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) next.email = "Email is required.";
    else if (!EMAIL_RE.test(trimmedEmail)) {
      next.email = "Enter a valid email address.";
    }
    if (!password) next.password = "Password is required.";
    return next;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      await authApi.login({ email: email.trim(), password });
      await refresh();
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const msg = extractErrorMessage(error, "Invalid email or password.");
      if (msg.toLowerCase().includes("not verified")) {
        setUnverified(true);
        setFormError("Your email is not verified yet. Check your inbox or resend the verification link.");
      } else {
        setUnverified(false);
        setFormError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onResend = async () => {
    if (!email.trim()) return;
    setResending(true);
    try {
      await authApi.resendVerification(email.trim());
      setResent(true);
    } catch {
      // Backend always returns 204
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <p className="auth-brand">Tracer</p>
        <h1 className="auth-title" id="login-title">
          Welcome back
        </h1>
        <p className="auth-subtitle">Sign in to continue tracking your issues.</p>

        {justRegistered && (
          <div className="auth-alert auth-alert--success" role="status">
            Account created. Please check your email to verify your account, then sign in.
          </div>
        )}

        {formError && (
          <div className="auth-alert" role="alert">
            {formError}
            {unverified && (
              <div style={{ marginTop: 8 }}>
                {resent ? (
                  <span style={{ fontSize: "13px", color: "#16a34a" }}>
                    Verification email resent. Check your inbox.
                  </span>
                ) : (
                  <button
                    type="button"
                    className="auth-link"
                    onClick={onResend}
                    disabled={resending}
                    style={{ fontSize: "13px", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline" }}
                  >
                    {resending ? "Sending..." : "Resend verification email"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              className="auth-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              disabled={submitting}
              required
              autoFocus
            />
            {errors.email && (
              <span className="auth-error" id="login-email-error">
                {errors.email}
              </span>
            )}
          </div>

          <div className="auth-field">
            <div className="auth-row">
              <label className="auth-label" htmlFor="login-password">
                Password
              </label>
              <Link to="/forgot-password" className="auth-link" style={{ fontSize: "13px" }}>
                Forgot password?
              </Link>
            </div>
            <div className="auth-input-wrapper">
              <input
                id="login-password"
                className="auth-input auth-input--with-action"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "login-password-error" : undefined}
                disabled={submitting}
                required
              />
              <button
                type="button"
                className="auth-input-action"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && (
              <span className="auth-error" id="login-password-error">
                {errors.password}
              </span>
            )}
          </div>

          <button
            type="submit"
            className="auth-submit"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && <span className="auth-spinner" aria-hidden="true" />}
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="auth-footer">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="auth-link">
            Create one
          </Link>
        </p>
      </section>
    </main>
  );
};

export default Login;
