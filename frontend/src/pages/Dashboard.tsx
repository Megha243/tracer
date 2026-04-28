import { Link, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import axios from "axios";

import { authApi } from "../api";
import { issuesApi } from "../api";
import { useAuth } from "../auth/useAuth";
import type { Issue } from "../types/api";

type DashboardStat = {
  label: string;
  value: string;
  hint: string;
};

function countByStatus(issues: Issue[]): Record<string, number> {
  return issues.reduce<Record<string, number>>((acc, issue) => {
    acc[issue.status] = (acc[issue.status] ?? 0) + 1;
    return acc;
  }, {});
}

function countHighPriority(issues: Issue[]): number {
  return issues.filter((i) => i.priority === "high" || i.priority === "critical")
    .length;
}

type DashboardQuickLink = {
  title: string;
  description: string;
  to: string;
  tone: "primary" | "neutral";
};

const DASH_PLACEHOLDER = "—";

const QUICK_LINKS: DashboardQuickLink[] = [
  {
    title: "Create Issue",
    description: "Log a bug, request, or task with priority and tags.",
    to: "/issues/create",
    tone: "primary",
  },
  {
    title: "Browse Issues",
    description: "Filter by status, priority, and assignee.",
    to: "/issues",
    tone: "neutral",
  },
];

const Dashboard = () => {
  const navigate = useNavigate();
  const { setAnonymous } = useAuth();

  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        setLoadError(null);
        setNeedsAuth(false);
        const data = await issuesApi.listIssues();
        if (!alive) return;
        setIssues(data);
      } catch (err) {
        if (!alive) return;
        setIssues(null);
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setNeedsAuth(true);
          setLoadError(null);
        } else {
          setNeedsAuth(false);
          setLoadError("Could not load issue stats.");
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const stats: DashboardStat[] = useMemo(() => {
    if (!issues) {
      return [
        { label: "Open Issues", value: DASH_PLACEHOLDER, hint: "Needs triage" },
        { label: "In Progress", value: DASH_PLACEHOLDER, hint: "Actively worked" },
        { label: "Resolved", value: DASH_PLACEHOLDER, hint: "Closed" },
        { label: "High Priority", value: DASH_PLACEHOLDER, hint: "Escalate today" },
      ];
    }

    const byStatus = countByStatus(issues);
    const open = byStatus.open ?? 0;
    const inProgress = byStatus.in_progress ?? 0;
    const resolved = byStatus.closed ?? 0;
    const highPriority = countHighPriority(issues);

    return [
      { label: "Open Issues", value: String(open), hint: "Needs triage" },
      { label: "In Progress", value: String(inProgress), hint: "Actively worked" },
      { label: "Resolved", value: String(resolved), hint: "Closed" },
      { label: "High Priority", value: String(highPriority), hint: "High + critical" },
    ];
  }, [issues]);

  const onLogout = async () => {
    await authApi.logoutAndInvalidateSession();
    setAnonymous();
    navigate("/login", { replace: true });
  };

  return (
    <div className="dash">
      <header className="dash__hero">
        <div className="dash__heroInner">
          <p className="dash__kicker">Tracer</p>
          <h1 className="dash__title">Team dashboard</h1>
          <p className="dash__sub">
            A quick pulse check on work in motion, plus shortcuts to the essentials.
          </p>
        </div>
        <div className="dash__heroGlow" aria-hidden="true" />
      </header>

      <main className="dash__main">
        <section className="dash__panel" aria-label="Quick actions">
          <div className="dash__panelHead">
            <h2 className="dash__h">Quick actions</h2>
            <button type="button" className="dash__textLink" onClick={onLogout}>
              Logout
            </button>
          </div>
          <div className="dash__cards">
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`dash__card dash__card--${item.tone}`}
              >
                <div className="dash__cardTop">
                  <span className="dash__cardTitle">{item.title}</span>
                  <span className="dash__cardArrow" aria-hidden="true">
                    {">"}
                  </span>
                </div>
                <span className="dash__cardDesc">{item.description}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="dash__panel" aria-label="Issue overview">
          <div className="dash__panelHead">
            <h2 className="dash__h">Issue overview</h2>
            <Link className="dash__textLink" to="/issues">
              View all
            </Link>
          </div>

          {needsAuth ? (
            <div className="dash__error" role="alert">
              <span>Please log in to see your issue stats.</span>
              <Link className="dash__errorLink" to="/login">
                Go to login
              </Link>
            </div>
          ) : null}

          {loadError ? (
            <p className="dash__error" role="alert">
              {loadError}
            </p>
          ) : null}

          <div className="dash__stats" role="list">
            {stats.map((s) => (
              <div key={s.label} className="dash__stat" role="listitem">
                <div className="dash__statLabel">{s.label}</div>
                <div className="dash__statRow">
                  <div className="dash__statValue" aria-label={s.value}>
                    {s.value}
                  </div>
                  <div className="dash__statHint">{s.hint}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="dash__divider" />

          <div className="dash__strip">
            <div className="dash__stripLeft">
              <div className="dash__stripTitle">Getting started</div>
              <div className="dash__stripDesc">
                Create your first issue, then use filters to narrow down what to work on.
              </div>
            </div>
            <div className="dash__stripRight">
              <Link className="dash__pill" to="/issues/create">
                New issue
              </Link>
              <Link className="dash__pill dash__pill--ghost" to="/issues">
                Browse
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Dashboard;
