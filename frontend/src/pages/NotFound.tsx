import { Link } from "react-router-dom";

const NotFound = () => (
  <div className="page">
    <div className="empty" style={{ minHeight: "60vh" }}>
      <div className="empty__icon">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <path d="M16 16s-1.5-2-4-2-4 2-4 2"/>
          <line x1="9" y1="9" x2="9.01" y2="9"/>
          <line x1="15" y1="9" x2="15.01" y2="9"/>
        </svg>
      </div>
      <h2 className="empty__title">Page not found</h2>
      <p className="empty__desc">The page you're looking for doesn't exist or has been moved.</p>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <Link to="/" className="btn btn--primary">Go to Dashboard</Link>
        <Link to="/projects" className="btn btn--secondary">View Projects</Link>
      </div>
    </div>
  </div>
);

export default NotFound;
