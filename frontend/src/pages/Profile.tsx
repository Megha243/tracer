import { useEffect, useState } from "react";
import axios from "axios";
import { authApi } from "../api";
import type { User } from "../types/api";
import { ProfileSkeleton } from "../components/Skeleton";

const Profile = () => {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const initial = user?.username?.charAt(0).toUpperCase() ?? "U";
  const joinDate = user ? new Date(user.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "";

  return (
    <div className="profile-page">
      {error && <div className="alert alert--error" style={{ marginBottom: 16 }}>{error}</div>}

      {!user && !error && <ProfileSkeleton />}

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
              <div className="profile-field__value">
                <span>{user.username}</span>
              </div>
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
