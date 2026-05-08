import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as authApi from "../api/auth";
import { extractErrorMessage } from "../utils/errors";
import { EMAIL_RE } from "../utils/validation";

const USERNAME_RE = /^[A-Za-z0-9_]+$/;

type FieldKey = "username" | "email" | "password" | "confirm";
type FieldErrors = Partial<Record<FieldKey, string>>;
const STRENGTH_LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;

function scorePassword(pw: string): number {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

const Register = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => scorePassword(password), [password]);

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    const u = username.trim();
    if (!u) e.username = "Username is required.";
    else if (u.length < 3) e.username = "At least 3 characters.";
    else if (u.length > 50) e.username = "Max 50 characters.";
    else if (!USERNAME_RE.test(u)) e.username = "Only letters, numbers, and _ allowed.";
    if (!email.trim()) e.email = "Email is required.";
    else if (!EMAIL_RE.test(email.trim())) e.email = "Enter a valid email.";
    if (!password) e.password = "Password is required.";
    else if (password.length < 8) e.password = "At least 8 characters.";
    else if (strength < 2) e.password = "Add numbers, symbols, or mixed case.";
    if (!confirm) e.confirm = "Confirm your password.";
    else if (confirm !== password) e.confirm = "Passwords do not match.";
    return e;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const fieldErrors = validate();
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) return;

    setSubmitting(true);
    try {
      await authApi.register({ username: username.trim(), email: email.trim(), password });
      navigate("/login", { replace: true, state: { justRegistered: true } });
    } catch (error) {
      setFormError(extractErrorMessage(error, "Could not create your account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth">
      <section className="auth__card">
        <p className="auth__brand">Tracer</p>
        <h1 className="auth__title">Create your account</h1>
        <p className="auth__subtitle">Start tracking issues in under a minute.</p>

        {formError && <div className="alert alert--error" role="alert">{formError}</div>}

        <form className="auth__form" onSubmit={onSubmit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="reg-username">Username</label>
            <input
              id="reg-username" className="input" type="text" autoComplete="username"
              placeholder="your_username" value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-invalid={Boolean(errors.username)} disabled={submitting} autoFocus
            />
            {errors.username ? (
              <span className="field__error">{errors.username}</span>
            ) : (
              <span className="field__hint">3-50 chars. Letters, numbers, _ only.</span>
            )}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="reg-email">Email</label>
            <input
              id="reg-email" className="input" type="email" inputMode="email"
              autoComplete="email" placeholder="you@example.com" value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)} disabled={submitting}
            />
            {errors.email && <span className="field__error">{errors.email}</span>}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="reg-password">Password</label>
            <div style={{ position: "relative" }}>
              <input
                id="reg-password" className="input"
                type={showPw ? "text" : "password"} autoComplete="new-password"
                placeholder="At least 8 characters" value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                disabled={submitting} style={{ paddingRight: 56 }}
              />
              <button
                type="button" className="auth__pw-toggle"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                aria-pressed={showPw}
                style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" }}
              >
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
            {password && (
              <div className="auth__strength" data-score={strength}>
                <div className="auth__strength-bar"><span/><span/><span/><span/></div>
                <span className="auth__strength-label">{STRENGTH_LABELS[strength]}</span>
              </div>
            )}
            {errors.password ? (
              <span className="field__error">{errors.password}</span>
            ) : (
              <span className="field__hint">Mix of letters, numbers, and symbols.</span>
            )}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="reg-confirm">Confirm password</label>
            <input
              id="reg-confirm" className="input"
              type={showPw ? "text" : "password"} autoComplete="new-password"
              placeholder="Re-enter your password" value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={Boolean(errors.confirm)} disabled={submitting}
            />
            {errors.confirm && <span className="field__error">{errors.confirm}</span>}
          </div>

          <button type="submit" className="auth__submit" disabled={submitting}>
            {submitting && <span className="auth__spinner" />}
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="auth__footer">
          Already have an account?{" "}
          <Link to="/login" className="auth__link">Sign in</Link>
        </p>
      </section>
    </main>
  );
};

export default Register;
