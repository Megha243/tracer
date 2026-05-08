import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

const NotFound = () => {
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(15);

  useEffect(() => {
    if (countdown <= 0) {
      navigate("/");
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, navigate]);

  return (
    <div className="notfound">
      <div className="notfound__container">
        {/* Animated illustration */}
        <div className="notfound__illustration">
          <svg
            width="280"
            height="180"
            viewBox="0 0 280 180"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="notfound__svg"
          >
            {/* Background circle */}
            <circle cx="140" cy="90" r="72" fill="var(--c-primary-soft)" className="notfound__circle" />

            {/* Large 404 text */}
            <text
              x="140"
              y="100"
              textAnchor="middle"
              fontFamily="var(--font)"
              fontSize="56"
              fontWeight="800"
              fill="var(--c-primary)"
              className="notfound__number"
            >
              404
            </text>

            {/* Magnifying glass searching */}
            <g className="notfound__search">
              <circle cx="210" cy="48" r="16" stroke="var(--c-primary)" strokeWidth="3" fill="none" />
              <line x1="222" y1="60" x2="234" y2="72" stroke="var(--c-primary)" strokeWidth="3" strokeLinecap="round" />
              {/* Question mark inside */}
              <text x="210" y="54" textAnchor="middle" fontFamily="var(--font)" fontSize="16" fontWeight="700" fill="var(--c-primary)">?</text>
            </g>

            {/* Floating dots */}
            <circle cx="52" cy="40" r="4" fill="var(--c-primary)" opacity="0.2" className="notfound__dot notfound__dot--1" />
            <circle cx="240" cy="130" r="3" fill="var(--c-primary)" opacity="0.15" className="notfound__dot notfound__dot--2" />
            <circle cx="36" cy="120" r="5" fill="var(--c-primary)" opacity="0.1" className="notfound__dot notfound__dot--3" />
            <circle cx="260" cy="50" r="3" fill="var(--c-primary)" opacity="0.2" className="notfound__dot notfound__dot--4" />

            {/* Broken path lines */}
            <path d="M20 150 L60 150 L80 130" stroke="var(--c-border-strong)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" opacity="0.4" />
            <path d="M200 150 L240 150 L260 140" stroke="var(--c-border-strong)" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 4" opacity="0.4" />
          </svg>
        </div>

        {/* Content */}
        <h1 className="notfound__title">Page not found</h1>
        <p className="notfound__desc">
          The page you're looking for doesn't exist, has been moved, or you may not have permission to view it.
        </p>

        {/* Navigation buttons */}
        <div className="notfound__actions">
          <Link to="/" className="btn btn--primary btn--lg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            Dashboard
          </Link>
          <Link to="/projects" className="btn btn--secondary btn--lg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
            Projects
          </Link>
          <button onClick={() => navigate(-1)} className="btn btn--ghost btn--lg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Go Back
          </button>
        </div>

        {/* Auto-redirect countdown */}
        <p className="notfound__redirect">
          Redirecting to dashboard in <span className="notfound__countdown">{countdown}s</span>
        </p>
      </div>
    </div>
  );
};

export default NotFound;
