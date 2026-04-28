import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import * as authApi from "../api/auth";
import { extractErrorMessage } from "../utils/errors";
import "./auth.css";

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

type FieldErrors = Partial<Record<"password" | "confirm", string>>;

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const strength = useMemo(() => scorePassword(password), [password]);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!password) next.password = "Password is required.";
    else if (password.length < 8)
      next.password = "Password must be at least 8 characters.";
    else if (strength < 2)
      next.password = "Add numbers, symbols, or mixed case to strengthen it.";

    if (!confirm) next.confirm = "Please confirm your password.";
    else if (confirm !== password) next.confirm = "Passwords do not match.";
    return next;
  };

  if (!token) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="auth-brand">Tracer</p>
          <h1 className="auth-title">Invalid link</h1>
          <p className="auth-subtitle">
            This password reset link is missing a token. Please request a new
            one.
          </p>
          <p className="auth-footer">
            <Link to="/forgot-password" className="auth-link">
              Request a new reset link
            </Link>
          </p>
        </section>
      </main>
    );
  }

  if (success) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="auth-brand">Tracer</p>
          <h1 className="auth-title">Password reset</h1>
          <div className="auth-alert auth-alert--success" role="status">
            Your password has been reset successfully.
          </div>
          <p className="auth-footer">
            <Link to="/login" className="auth-link">
              Sign in with your new password
            </Link>
          </p>
        </section>
      </main>
    );
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      await authApi.resetPassword(token, password);
      setSuccess(true);
    } catch (err) {
      setFormError(
        extractErrorMessage(
          err,
          "Could not reset password. The link may have expired.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-title">
        <p className="auth-brand">Tracer</p>
        <h1 className="auth-title" id="reset-title">
          Set a new password
        </h1>
        <p className="auth-subtitle">
          Choose a strong password for your account.
        </p>

        {formError && (
          <div className="auth-alert" role="alert">
            {formError}
          </div>
        )}

        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="reset-password">
              New password
            </label>
            <div className="auth-input-wrapper">
              <input
                id="reset-password"
                className="auth-input auth-input--with-action"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                aria-describedby="reset-password-hint reset-password-error"
                disabled={submitting}
                required
                autoFocus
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
              <span className="auth-error" id="reset-password-error">
                {errors.password}
              </span>
            ) : (
              <span className="auth-hint" id="reset-password-hint">
                Use 8+ characters with a mix of letters, numbers, and symbols.
              </span>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="reset-confirm">
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              className="auth-input"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={Boolean(errors.confirm)}
              aria-describedby={
                errors.confirm ? "reset-confirm-error" : undefined
              }
              disabled={submitting}
              required
            />
            {errors.confirm && (
              <span className="auth-error" id="reset-confirm-error">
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
            {submitting ? "Resetting..." : "Reset password"}
          </button>
        </form>

        <p className="auth-footer">
          <Link to="/login" className="auth-link">
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
};

export default ResetPassword;
