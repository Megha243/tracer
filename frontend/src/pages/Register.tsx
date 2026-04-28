import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import * as authApi from "../api/auth";
import { extractErrorMessage } from "../utils/errors";
import "./auth.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[A-Za-z0-9_]+$/;

type FieldKey = "username" | "email" | "password" | "confirm";
type FieldErrors = Partial<Record<FieldKey, string>>;

const STRENGTH_LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;

function scorePassword(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return Math.min(score, 4);
}

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  const strength = useMemo(() => scorePassword(password), [password]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    const trimmedUsername = username.trim();
    if (!trimmedUsername) next.username = "Username is required.";
    else if (trimmedUsername.length < 3)
      next.username = "Username must be at least 3 characters.";
    else if (trimmedUsername.length > 50)
      next.username = "Username must be at most 50 characters.";
    else if (!USERNAME_RE.test(trimmedUsername))
      next.username = "Only letters, numbers, and _ are allowed.";

    if (!email.trim()) next.email = "Email is required.";
    else if (!EMAIL_RE.test(email.trim()))
      next.email = "Enter a valid email address.";

    if (!password) next.password = "Password is required.";
    else if (password.length < 8)
      next.password = "Password must be at least 8 characters.";
    else if (strength < 2)
      next.password = "Add numbers, symbols, or mixed case to strengthen it.";

    if (!confirm) next.confirm = "Please confirm your password.";
    else if (confirm !== password) next.confirm = "Passwords do not match.";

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
      await authApi.register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      setRegistered(true);
    } catch (error) {
      setFormError(
        extractErrorMessage(error, "Could not create your account."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const onResend = async () => {
    setResending(true);
    try {
      await authApi.resendVerification(email.trim());
      setResent(true);
    } catch {
      // Silently ignore — the backend always returns 204
    } finally {
      setResending(false);
    }
  };

  if (registered) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="auth-brand">Tracer</p>
          <h1 className="auth-title">Check your email</h1>
          <p className="auth-subtitle">
            We sent a verification link to{" "}
            <strong>{email.trim()}</strong>. Click the link to verify your
            account and get started.
          </p>
          <p className="auth-hint" style={{ marginTop: 8 }}>
            The link expires in 24 hours.
          </p>

          {resent && (
            <div className="auth-alert auth-alert--success" role="status" style={{ marginTop: 16 }}>
              Verification email resent.
            </div>
          )}

          <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <button
              type="button"
              className="auth-submit"
              onClick={onResend}
              disabled={resending || resent}
              style={{ background: "transparent", color: "var(--accent)", border: "1px solid var(--accent)" }}
            >
              {resending ? "Sending..." : resent ? "Email resent" : "Resend verification email"}
            </button>
          </div>

          <p className="auth-footer">
            Already verified?{" "}
            <Link to="/login" className="auth-link">
              Sign in
            </Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <p className="auth-brand">Tracer</p>
        <h1 className="auth-title" id="register-title">
          Create your account
        </h1>
        <p className="auth-subtitle">
          Start tracking issues in under a minute.
        </p>

        {formError && (
          <div className="auth-alert" role="alert">
            {formError}
          </div>
        )}

        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="register-username">
              Username
            </label>
            <input
              id="register-username"
              className="auth-input"
              type="text"
              autoComplete="username"
              placeholder="your_username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-invalid={Boolean(errors.username)}
              aria-describedby={
                errors.username
                  ? "register-username-error"
                  : "register-username-hint"
              }
              disabled={submitting}
              required
              autoFocus
            />
            {errors.username ? (
              <span className="auth-error" id="register-username-error">
                {errors.username}
              </span>
            ) : (
              <span className="auth-hint" id="register-username-hint">
                3–50 characters. Letters, numbers, and _ only.
              </span>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="register-email">
              Email
            </label>
            <input
              id="register-email"
              className="auth-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "register-email-error" : undefined
              }
              disabled={submitting}
              required
            />
            {errors.email && (
              <span className="auth-error" id="register-email-error">
                {errors.email}
              </span>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="register-password">
              Password
            </label>
            <div className="auth-input-wrapper">
              <input
                id="register-password"
                className="auth-input auth-input--with-action"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby="register-password-hint register-password-error"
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
            {password && (
              <div
                className="auth-strength"
                data-score={strength}
                aria-hidden="true"
              >
                <div className="auth-strength-bar">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <span className="auth-strength-label">
                  Strength: {STRENGTH_LABELS[strength]}
                </span>
              </div>
            )}
            {errors.password ? (
              <span className="auth-error" id="register-password-error">
                {errors.password}
              </span>
            ) : (
              <span className="auth-hint" id="register-password-hint">
                Use 8+ characters with a mix of letters, numbers, and symbols.
              </span>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="register-confirm">
              Confirm password
            </label>
            <input
              id="register-confirm"
              className="auth-input"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={Boolean(errors.confirm)}
              aria-describedby={
                errors.confirm ? "register-confirm-error" : undefined
              }
              disabled={submitting}
              required
            />
            {errors.confirm && (
              <span className="auth-error" id="register-confirm-error">
                {errors.confirm}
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
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account?{" "}
          <Link to="/login" className="auth-link">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
};

export default Register;
