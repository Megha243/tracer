import { useAuth } from "../auth/useAuth";

const Profile = () => {
  const { state } = useAuth();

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
    </div>
  );
};

export default Profile;
