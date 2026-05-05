import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";

import * as authApi from "../api/auth";
import { extractErrorMessage } from "../utils/errors";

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
    else if (password.length < 8) next.password = "Password must be at least 8 characters.";
    else if (strength < 2) next.password = "Add numbers, symbols, or mixed case to strengthen it.";
    if (!confirm) next.confirm = "Please confirm your password.";
    else if (confirm !== password) next.confirm = "Passwords do not match.";
    return next;
  };

  if (!token) {
    return (
      <main className="auth">
        <section className="auth__card">
          <p className="auth__brand">Tracer</p>
          <h1 className="auth__title">Invalid link</h1>
          <p className="auth__subtitle">This password reset link is missing a token. Please request a new one.</p>
          <p className="auth__footer">
            <Link to="/forgot-password" className="auth__link">Request a new reset link</Link>
          </p>
        </section>
      </main>
    );
  }

  if (success) {
    return (
      <main className="auth">
        <section className="auth__card">
          <p className="auth__brand">Tracer</p>
          <h1 className="auth__title">Password reset</h1>
          <div className="alert alert--success" role="status">Your password has been reset successfully.</div>
          <p className="auth__footer">
            <Link to="/login" className="auth__link">Sign in with your new password</Link>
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
      setFormError(extractErrorMessage(err, "Could not reset password. The link may have expired."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth">
      <section className="auth__card" aria-labelledby="reset-title">
        <p className="auth__brand">Tracer</p>
        <h1 className="auth__title" id="reset-title">Set a new password</h1>
        <p className="auth__subtitle">Choose a strong password for your account.</p>

        {formError && <div className="alert alert--error" role="alert">{formError}</div>}

        <form className="auth__form" onSubmit={onSubmit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="reset-password">New password</label>
            <div style={{ position: "relative" }}>
              <input
                id="reset-password"
                className="input"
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
                style={{ paddingRight: 52 }}
              />
              <button
                type="button"
                className="auth__pw-toggle"
                style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" }}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {password && (
              <div className="auth__strength" data-score={strength} aria-hidden="true">
                <div className="auth__strength-bar"><span /><span /><span /><span /></div>
                <span className="auth__strength-label">Strength: {STRENGTH_LABELS[strength]}</span>
              </div>
            )}
            {errors.password ? (
              <span className="field__error" id="reset-password-error">{errors.password}</span>
            ) : (
              <span className="field__hint" id="reset-password-hint">Use 8+ characters with a mix of letters, numbers, and symbols.</span>
            )}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="reset-confirm">Confirm new password</label>
            <div style={{ position: "relative" }}>
              <input
                id="reset-confirm"
                className="input"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                aria-invalid={Boolean(errors.confirm)}
                aria-describedby={errors.confirm ? "reset-confirm-error" : undefined}
                disabled={submitting}
                required
                style={{ paddingRight: 52 }}
              />
              <button
                type="button"
                className="auth__pw-toggle"
                style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" }}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.confirm && <span className="field__error" id="reset-confirm-error">{errors.confirm}</span>}
          </div>

          <label className="auth__show-pw" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer", color: "var(--c-text)" }}>
            <input
              type="checkbox"
              checked={showPassword}
              onChange={() => setShowPassword((v) => !v)}
              style={{ accentColor: "var(--c-primary)" }}
            />
            Show password
          </label>

          <button type="submit" className="auth__submit" disabled={submitting} aria-busy={submitting}>
            {submitting && <span className="auth__spinner" aria-hidden="true" />}
            {submitting ? "Resetting..." : "Reset password"}
          </button>
        </form>

        <p className="auth__footer">
          <Link to="/login" className="auth__link">Back to sign in</Link>
        </p>
      </section>
    </main>
  );
};

export default ResetPassword;
