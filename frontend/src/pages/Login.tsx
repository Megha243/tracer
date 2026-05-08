import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as authApi from "../api/auth";
import { extractErrorMessage } from "../utils/errors";
import { useAuth } from "../auth/useAuth";
import { EMAIL_RE } from "../utils/validation";
import { useToast } from "../components/toast";

type FieldErrors = Partial<Record<"email" | "password", string>>;

const Login = () => {
  const navigate = useNavigate();
  const { refresh, state } = useAuth();
  const { addToast } = useToast();

  useEffect(() => {
    if (state.status === "authenticated") navigate("/", { replace: true });
  }, [navigate, state.status]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): FieldErrors => {
    const e: FieldErrors = {};
    const trimmed = email.trim();
    if (!trimmed) e.email = "Email is required.";
    else if (!EMAIL_RE.test(trimmed)) e.email = "Enter a valid email address.";
    if (!password) e.password = "Password is required.";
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
      await authApi.login({ email: email.trim(), password });
      // Set session hint cookie on frontend domain so refresh() doesn't bail out
      document.cookie = "logged_in=1; path=/; max-age=604800; SameSite=Lax";
      await refresh();
      addToast("success", "Welcome back!");
      // Navigation is handled by the useEffect watching state.status
    } catch (error) {
      setFormError(extractErrorMessage(error, "Invalid email or password."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth">
      <section className="auth__card">
        <p className="auth__brand">Tracer</p>
        <h1 className="auth__title">Welcome back</h1>
        <p className="auth__subtitle">Sign in to continue tracking your issues.</p>

        {formError && <div className="alert alert--error" role="alert">{formError}</div>}

        <form className="auth__form" onSubmit={onSubmit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(errors.email)}
              disabled={submitting}
              autoFocus
            />
            {errors.email && <span className="field__error">{errors.email}</span>}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="login-password">Password</label>
            <div style={{ position: "relative" }}>
              <input
                id="login-password"
                className="input"
                type={showPw ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(errors.password)}
                disabled={submitting}
                style={{ paddingRight: 56 }}
              />
              <button
                type="button"
                className="auth__pw-toggle"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? "Hide password" : "Show password"}
                aria-pressed={showPw}
                style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" }}
              >
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && <span className="field__error">{errors.password}</span>}
          </div>

          <div className="auth__row">
            <span />
            <Link to="/forgot-password" className="auth__link">Forgot password?</Link>
          </div>

          <button type="submit" className="auth__submit" disabled={submitting}>
            {submitting && <span className="auth__spinner" />}
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="auth__footer">
          Don&apos;t have an account?{" "}
          <Link to="/register" className="auth__link">Create one</Link>
        </p>
      </section>
    </main>
  );
};

export default Login;
