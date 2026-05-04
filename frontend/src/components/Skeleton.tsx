type Props = {
  width?: string;
  height?: string;
  radius?: string;
  className?: string;
};

const Skeleton = ({ width = "100%", height = "16px", radius = "var(--radius-sm)", className }: Props) => (
  <div
    className={`skeleton${className ? ` ${className}` : ""}`}
    style={{ width, height, borderRadius: radius }}
    aria-hidden="true"
  />
);

/* ── Preset skeleton layouts ────────────────────────── */

export const CardSkeleton = () => (
  <div className="card card--padded" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <Skeleton width="60%" height="14px" />
    <Skeleton width="100%" height="12px" />
    <Skeleton width="40%" height="12px" />
  </div>
);

export const StatsSkeleton = () => (
  <div className="stats" style={{ marginBottom: 16 }}>
    {[1, 2, 3, 4].map((i) => (
      <div key={i} className="stat">
        <Skeleton width="50%" height="11px" />
        <Skeleton width="30%" height="22px" className="skeleton--mt" />
      </div>
    ))}
  </div>
);

export const TableRowSkeleton = ({ rows = 5 }: { rows?: number }) => (
  <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <Skeleton width="35%" height="14px" />
        <Skeleton width="15%" height="14px" />
        <Skeleton width="10%" height="14px" />
        <Skeleton width="20%" height="14px" />
      </div>
    ))}
  </div>
);

export const IssueCardSkeleton = ({ count = 5 }: { count?: number }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="card card--padded" style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", gap: 6 }}>
            <Skeleton width="60px" height="18px" radius="4px" />
            <Skeleton width="60px" height="18px" radius="4px" />
          </div>
          <Skeleton width="70%" height="14px" />
          <Skeleton width="90%" height="12px" />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end" }}>
          <Skeleton width="80px" height="11px" />
          <Skeleton width="60px" height="11px" />
        </div>
      </div>
    ))}
  </div>
);

export const IssueDetailSkeleton = () => (
  <div className="page">
    <div style={{ marginBottom: 20 }}>
      <Skeleton width="100px" height="28px" className="skeleton--mb" />
      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <Skeleton width="60px" height="20px" radius="4px" />
        <Skeleton width="60px" height="20px" radius="4px" />
      </div>
      <Skeleton width="50%" height="22px" />
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 16 }}>
      <div>
        <div className="card card--padded" style={{ marginBottom: 16 }}>
          <Skeleton width="80px" height="13px" className="skeleton--mb" />
          <Skeleton width="100%" height="12px" />
          <Skeleton width="90%" height="12px" className="skeleton--mt" />
          <Skeleton width="60%" height="12px" className="skeleton--mt" />
        </div>
        <div className="card card--padded">
          <Skeleton width="120px" height="13px" className="skeleton--mb" />
          <CommentSkeleton count={2} />
        </div>
      </div>
      <aside>
        <div className="card card--padded">
          <Skeleton width="60px" height="13px" className="skeleton--mb" />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <Skeleton width="60px" height="12px" />
              <Skeleton width="80px" height="12px" />
            </div>
          ))}
        </div>
      </aside>
    </div>
  </div>
);

export const CommentSkeleton = ({ count = 3 }: { count?: number }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="comment" style={{ background: "var(--c-bg-alt)" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
          <Skeleton width="22px" height="22px" radius="50%" />
          <Skeleton width="80px" height="12px" />
          <Skeleton width="40px" height="11px" />
        </div>
        <Skeleton width="95%" height="12px" />
        <Skeleton width="60%" height="12px" className="skeleton--mt" />
      </div>
    ))}
  </div>
);

export const BoardSkeleton = () => (
  <div className="board">
    {["To Do", "Ongoing", "Done"].map((label) => (
      <div key={label} className="board__col">
        <div className="board__col-head">
          <Skeleton width="60px" height="11px" />
          <Skeleton width="20px" height="16px" radius="4px" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="board__card" style={{ cursor: "default" }}>
            <Skeleton width="80%" height="13px" className="skeleton--mb" />
            <div style={{ display: "flex", gap: 6 }}>
              <Skeleton width="50px" height="16px" radius="4px" />
              <Skeleton width="60px" height="12px" />
            </div>
          </div>
        ))}
      </div>
    ))}
  </div>
);

export const ProjectSidebarSkeleton = () => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "4px 8px" }}>
    {[1, 2, 3, 4].map((i) => (
      <Skeleton key={i} width="100%" height="32px" radius="var(--radius-sm)" />
    ))}
  </div>
);

export const ProfileSkeleton = () => (
  <div className="profile-page">
    <div className="profile-page__content">
      <div className="profile-hero" style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Skeleton width="72px" height="72px" radius="50%" />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
          <Skeleton width="40%" height="20px" />
          <Skeleton width="60%" height="14px" />
        </div>
      </div>
      <div className="profile-card">
        <Skeleton width="120px" height="16px" className="skeleton--mb" />
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="profile-field" style={{ marginBottom: 12 }}>
            <Skeleton width="80px" height="12px" />
            <Skeleton width="50%" height="14px" className="skeleton--mt" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export default Skeleton;
