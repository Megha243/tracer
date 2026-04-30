import { useEffect, useState } from "react";
import axios from "axios";
import { authApi } from "../api";
import { useAuth } from "../auth/useAuth";
import type { User } from "../types/api";

const Profile = () => {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useAuth();

  const [editing, setEditing] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await authApi.me();
        if (alive) setUser(me);
      } catch (err) {
        if (!alive) return;
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setError("Please log in to view your profile.");
        } else {
          setError("Could not load profile.");
        }
      }
    })();
    return () => { alive = false; };
  }, []);

  const startEdit = () => { setNewUsername(user?.username ?? ""); setSaveError(null); setEditing(true); };
  const cancelEdit = () => { setEditing(false); setSaveError(null); };

  const saveUsername = async () => {
    const trimmed = newUsername.trim();
    if (!trimmed) { setSaveError("Username cannot be empty."); return; }
    if (trimmed === user?.username) { setEditing(false); return; }
    setSaving(true); setSaveError(null);
    try {
      const updated = await authApi.updateProfile({ username: trimmed });
      setUser(updated); setEditing(false);
      void refresh();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.detail) {
        setSaveError(String(err.response.data.detail));
      } else {
        setSaveError("Failed to update username.");
      }
    } finally { setSaving(false); }
  };

  const initial = user?.username?.charAt(0).toUpperCase() ?? "U";
  const joinDate = user ? new Date(user.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "";

  return (
    <div className="profile-page">
      {error && <div className="alert alert--error" style={{ marginBottom: 16 }}>{error}</div>}

      {user && (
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

          {/* Details card */}
          <div className="profile-card">
            <h3 className="profile-card__title">Account Details</h3>

            <div className="profile-field">
              <label className="profile-field__label">Username</label>
              {editing ? (
                <div className="profile-field__edit">
                  <input
                    className="input"
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") void saveUsername(); if (e.key === "Escape") cancelEdit(); }}
                    disabled={saving}
                    autoFocus
                  />
                  <button type="button" className="btn btn--primary btn--sm" disabled={saving} onClick={() => void saveUsername()}>
                    {saving ? "Saving..." : "Save"}
                  </button>
                  <button type="button" className="btn btn--secondary btn--sm" disabled={saving} onClick={cancelEdit}>Cancel</button>
                </div>
              ) : (
                <div className="profile-field__value">
                  <span>{user.username}</span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={startEdit}>Edit</button>
                </div>
              )}
              {saveError && <p className="profile-field__error">{saveError}</p>}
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
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
