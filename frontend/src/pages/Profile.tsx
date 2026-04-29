import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";
import type { User } from "../types/api";

const Profile = () => {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useAuth();

  // Username editing
  const [editing, setEditing] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setError(null);
        const me = await authApi.me();
        if (!alive) return;
        setUser(me);
      } catch (err) {
        if (!alive) return;
        setUser(null);
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setError("Please log in to view your profile.");
        } else {
          setError("Could not load profile details.");
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const startEdit = () => {
    setNewUsername(user?.username ?? "");
    setSaveError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setSaveError(null);
  };

  const saveUsername = async () => {
    const trimmed = newUsername.trim();
    if (!trimmed) {
      setSaveError("Username cannot be empty.");
      return;
    }
    if (trimmed === user?.username) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const updated = await authApi.updateProfile({ username: trimmed });
      setUser(updated);
      setEditing(false);
      // Refresh auth context so header avatar updates
      void refresh();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.detail) {
        setSaveError(String(err.response.data.detail));
      } else {
        setSaveError("Failed to update username.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="dash">
      <header className="dash__hero">
        <div className="dash__heroInner">
          <p className="dash__kicker">Account</p>
          <h1 className="dash__title">Profile</h1>
          <p className="dash__sub">Your current session details.</p>
        </div>
        <div className="dash__heroGlow" aria-hidden="true" />
      </header>

      <main className="dash__main">
        <section className="dash__panel" aria-label="Profile details">
          {error ? (
            <div className="dash__error" role="alert">
              <span>{error}</span>
              {error.includes("log in") ? (
                <Link className="dash__errorLink" to="/login">
                  Go to login
                </Link>
              ) : null}
            </div>
          ) : null}

          {user ? (
            <div className="profile__grid">
              <div className="profile__row">
                <span className="profile__k">Email</span>
                <span className="profile__v">{user.email}</span>
              </div>
              <div className="profile__row">
                <span className="profile__k">Username</span>
                {editing ? (
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flex: 1 }}>
                    <input
                      className="proj-input"
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void saveUsername();
                        if (e.key === "Escape") cancelEdit();
                      }}
                      disabled={saving}
                      autoFocus
                      style={{ maxWidth: 240, padding: "6px 10px", fontSize: 14 }}
                    />
                    <button
                      type="button"
                      className="proj-btn proj-btn--sm"
                      disabled={saving}
                      onClick={() => void saveUsername()}
                    >
                      {saving ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      className="proj-btn proj-btn--ghost proj-btn--sm"
                      disabled={saving}
                      onClick={cancelEdit}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <span className="profile__v" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    {user.username}
                    <button
                      type="button"
                      className="proj-btn proj-btn--ghost proj-btn--sm"
                      onClick={startEdit}
                      style={{ padding: "2px 8px", fontSize: 12 }}
                    >
                      Edit
                    </button>
                  </span>
                )}
              </div>
              {saveError && (
                <div className="profile__row">
                  <span className="profile__k" />
                  <span style={{ color: "var(--danger)", fontSize: 13 }}>{saveError}</span>
                </div>
              )}
              <div className="profile__row">
                <span className="profile__k">Active</span>
                <span className="profile__v">{String(user.is_active)}</span>
              </div>
              <div className="profile__row">
                <span className="profile__k">Created</span>
                <span className="profile__v">{user.created_at}</span>
              </div>
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
};

export default Profile;
