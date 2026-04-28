import { Link } from "react-router-dom";

const NotFound = () => {
  return (
    <div className="dash">
      <header className="dash__hero">
        <div className="dash__heroInner">
          <p className="dash__kicker">404</p>
          <h1 className="dash__title">Page not found</h1>
          <p className="dash__sub">
            The route you tried does not exist, or it has not been wired yet.
          </p>
        </div>
        <div className="dash__heroGlow" aria-hidden="true" />
      </header>

      <main className="dash__main">
        <section className="dash__panel">
          <div className="issueEmpty">
            <p className="dash__sub">Head back to the dashboard and continue from there.</p>
            <div className="dash__stripRight">
              <Link className="dash__pill" to="/">
                Dashboard
              </Link>
              <Link className="dash__pill dash__pill--ghost" to="/issues">
                Issues
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default NotFound;
