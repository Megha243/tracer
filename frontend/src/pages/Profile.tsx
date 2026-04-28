import { useEffect, useState } from "react";

import { authApi } from "../api";
import type { User } from "../types/api";

const Profile = () => {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const me = await authApi.me();
        if (!alive) return;
        setUser(me);
      } catch {
        if (!alive) return;
        setError("Please log in to view your profile.");
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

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
          {error ? <p className="dash__error">{error}</p> : null}

          {user ? (
            <div className="profile__grid">
              <div className="profile__row">
                <span className="profile__k">Email</span>
                <span className="profile__v">{user.email}</span>
              </div>
              <div className="profile__row">
                <span className="profile__k">Username</span>
                <span className="profile__v">{user.username}</span>
              </div>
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
