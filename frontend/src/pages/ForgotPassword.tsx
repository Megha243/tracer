import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import * as authApi from "../api/auth";
import { extractErrorMessage } from "../utils/errors";
import { EMAIL_RE } from "../utils/validation";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validate = (): string | null => {
    const trimmed = email.trim();
    if (!trimmed) return "Email is required.";
    if (!EMAIL_RE.test(trimmed)) return "Enter a valid email address.";
    return null;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const fieldError = validate();
    setEmailError(fieldError);
    if (fieldError) return;
    setSubmitting(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSubmitted(true);
    } catch (err) {
      setError(extractErrorMessage(err, "Something went wrong. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <main className="auth">
        <section className="auth__card">
          <p className="auth__brand">Tracer</p>
          <h1 className="auth__title">Check your email</h1>
          <p className="auth__subtitle">
            If an account exists for <strong>{email.trim()}</strong>, we sent a password reset link. It expires in 1 hour.
          </p>
          <p className="auth__footer">
            <Link to="/login" className="auth__link">Back to sign in</Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="auth">
      <section className="auth__card" aria-labelledby="forgot-title">
        <p className="auth__brand">Tracer</p>
        <h1 className="auth__title" id="forgot-title">Forgot your password?</h1>
        <p className="auth__subtitle">Enter the email associated with your account and we'll send a reset link.</p>

        {error && <div className="alert alert--error" role="alert">{error}</div>}

        <form className="auth__form" onSubmit={onSubmit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              className="input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              disabled={submitting}
              required
              autoFocus
            />
            {emailError && <span className="field__error" id="forgot-email-error">{emailError}</span>}
          </div>

          <button type="submit" className="auth__submit" disabled={submitting} aria-busy={submitting}>
            {submitting && <span className="auth__spinner" aria-hidden="true" />}
            {submitting ? "Sending..." : "Send reset link"}
          </button>
        </form>

        <p className="auth__footer">
          Remember your password?{" "}
          <Link to="/login" className="auth__link">Sign in</Link>
        </p>
      </section>
    </main>
  );
};

export default ForgotPassword;
