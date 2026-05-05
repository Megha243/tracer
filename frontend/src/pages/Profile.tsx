import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/useAuth";
import { updateProfile, changePassword } from "../api/users";
import { extractErrorMessage } from "../utils/errors";

const USERNAME_RE = /^[a-zA-Z0-9_]{3,50}$/;

const Profile = () => {
  const { state, refresh } = useAuth();

  // ── Edit profile state ─────────────────────
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // ── Change password state ──────────────────
  const [showPwForm, setShowPwForm] = useState(false);
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  if (state.status === "loading") {
    return (
      <div className="profile-page">
        <div className="empty">
          <span className="auth__spinner" style={{ width: 20, height: 20, borderWidth: 2, borderColor: "var(--c-border-strong)", borderTopColor: "var(--c-primary)" }} />
          <p style={{ fontSize: 13, color: "var(--c-text-muted)" }}>Loading profile...</p>
        </div>
      </div>
    );
  }

  if (state.status !== "authenticated" || !state.user) {
    return (
      <div className="profile-page">
        <div className="alert alert--error" style={{ marginBottom: 16 }}>Please log in to view your profile.</div>
      </div>
    );
  }

  const user = state.user;
  const initial = user.username?.charAt(0).toUpperCase() ?? "U";
  const joinDate = new Date(user.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

  const startEditing = () => {
    setUsername(user.username);
    setProfileError(null);
    setProfileSuccess(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setProfileError(null);
  };

  const onSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const trimmed = username.trim();
    if (!trimmed) { setProfileError("Username is required."); return; }
    if (!USERNAME_RE.test(trimmed)) { setProfileError("3-50 chars, letters, digits & underscores only."); return; }
    if (trimmed === user.username) { setEditing(false); return; }

    setSavingProfile(true);
    try {
      await updateProfile({ username: trimmed });
      await refresh();
      setProfileSuccess("Profile updated.");
      setEditing(false);
    } catch (err) {
      setProfileError(extractErrorMessage(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const onChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPw) { setPwError("Current password is required."); return; }
    if (!newPw) { setPwError("New password is required."); return; }
    if (newPw.length < 8) { setPwError("New password must be at least 8 characters."); return; }
    if (newPw !== confirmPw) { setPwError("Passwords do not match."); return; }

    setSavingPw(true);
    try {
      await changePassword({ current_password: currentPw, new_password: newPw });
      setPwSuccess("Password changed successfully.");
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setShowPwForm(false);
    } catch (err) {
      setPwError(extractErrorMessage(err, "Failed to change password."));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="profile-page__content">
        {/* Hero card */}
        <div className="profile-hero">
          <div className="profile-hero__avatar">{initial}</div>
          <div className="profile-hero__info">
            <h2 className="profile-hero__name">{user.username}</h2>
            <p className="profile-hero__email">{user.email}</p>
          </div>
          <div className="profile-hero__badges">
            <span className={`badge ${user.is_active ? "badge--success" : "badge--neutral"}`}>
              {user.is_active ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {/* Profile details card */}
        <div className="profile-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h3 className="profile-card__title" style={{ margin: 0 }}>Account Details</h3>
            {!editing && (
              <button className="btn btn--sm btn--ghost" type="button" onClick={startEditing}>
                Edit
              </button>
            )}
          </div>

          {profileSuccess && <div className="alert alert--success" style={{ marginBottom: 12 }}>{profileSuccess}</div>}
          {profileError && !editing && <div className="alert alert--error" style={{ marginBottom: 12 }}>{profileError}</div>}

          <form onSubmit={onSaveProfile}>
            <div className="profile-field">
              <label className="profile-field__label">Username</label>
              {editing ? (
                <div className="profile-field__edit">
                  <input
                    className="input"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoFocus
                    disabled={savingProfile}
                  />
                </div>
              ) : (
                <div className="profile-field__value">
                  <span>{user.username}</span>
                </div>
              )}
              {editing && profileError && <p className="profile-field__error">{profileError}</p>}
            </div>

            <div className="profile-field">
              <label className="profile-field__label">Email</label>
              <div className="profile-field__value">
                <span>{user.email}</span>
              </div>
            </div>

            <div className="profile-field">
              <label className="profile-field__label">Member since</label>
              <div className="profile-field__value">
                <span>{joinDate}</span>
              </div>
            </div>

            <div className="profile-field">
              <label className="profile-field__label">Account status</label>
              <div className="profile-field__value">
                <span className={`badge ${user.is_active ? "badge--success" : "badge--neutral"}`}>
                  {user.is_active ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            {editing && (
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <button className="btn btn--sm btn--primary" type="submit" disabled={savingProfile}>
                  {savingProfile ? "Saving…" : "Save"}
                </button>
                <button className="btn btn--sm btn--ghost" type="button" onClick={cancelEditing} disabled={savingProfile}>
                  Cancel
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Change password card */}
        <div className="profile-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <h3 className="profile-card__title" style={{ margin: 0 }}>Password</h3>
            {!showPwForm && (
              <button
                className="btn btn--sm btn--ghost"
                type="button"
                onClick={() => { setShowPwForm(true); setPwError(null); setPwSuccess(null); }}
              >
                Change password
              </button>
            )}
          </div>

          {pwSuccess && <div className="alert alert--success" style={{ marginBottom: 12 }}>{pwSuccess}</div>}
          {pwError && !showPwForm && <div className="alert alert--error" style={{ marginBottom: 12 }}>{pwError}</div>}

          {showPwForm && (
            <form onSubmit={onChangePassword}>
              <div className="profile-field">
                <label className="profile-field__label">Current password</label>
                <div style={{ position: "relative" }}>
                  <input
                    className="input"
                    type={showOldPw ? "text" : "password"}
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    autoComplete="current-password"
                    disabled={savingPw}
                    style={{ paddingRight: 52 }}
                  />
                  <button
                    type="button"
                    className="auth__pw-toggle"
                    style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" }}
                    onClick={() => setShowOldPw((v) => !v)}
                    aria-label={showOldPw ? "Hide password" : "Show password"}
                  >
                    {showOldPw ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div className="profile-field">
                <label className="profile-field__label">New password</label>
                <div style={{ position: "relative" }}>
                  <input
                    className="input"
                    type={showNewPw ? "text" : "password"}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    autoComplete="new-password"
                    disabled={savingPw}
                    style={{ paddingRight: 52 }}
                  />
                  <button
                    type="button"
                    className="auth__pw-toggle"
                    style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)" }}
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={showNewPw ? "Hide password" : "Show password"}
                  >
                    {showNewPw ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div className="profile-field">
                <label className="profile-field__label">Confirm new password</label>
                <div>
                  <input
                    className="input"
                    type={showNewPw ? "text" : "password"}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    autoComplete="new-password"
                    disabled={savingPw}
                  />
                </div>
              </div>

              {pwError && <p className="profile-field__error">{pwError}</p>}

              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <button className="btn btn--sm btn--primary" type="submit" disabled={savingPw}>
                  {savingPw ? "Changing…" : "Change password"}
                </button>
                <button
                  className="btn btn--sm btn--ghost"
                  type="button"
                  disabled={savingPw}
                  onClick={() => { setShowPwForm(false); setShowOldPw(false); setShowNewPw(false); setCurrentPw(""); setNewPw(""); setConfirmPw(""); setPwError(null); }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
