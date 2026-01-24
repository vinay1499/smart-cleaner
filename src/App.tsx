import logo from "./assets/smart_cleaner_logo.png";
import "./App.css";

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img className="brand-logo" src={logo} alt="Smart Cleaner logo" />
          <div>
            <p className="brand-eyebrow">Smart Cleaner</p>
            <h1>Clear space with confidence</h1>
            <p className="brand-subtitle">
              Scan folders, filter with precision, and clean safely with one
              click.
            </p>
          </div>
        </div>
        <div className="header-actions">
          <button className="button primary" type="button">
            Pick folder
          </button>
          <button className="button ghost" type="button">
            Rescan
          </button>
        </div>
      </header>

      <section className="status-bar">
        <div className="status-chip">No folder selected</div>
        <div className="status-chip">0 files</div>
        <div className="status-chip">0 MB</div>
      </section>

      <div className="layout">
        <section className="panel panel-filters">
          <div className="panel-title">
            <h2>Filters</h2>
            <span className="panel-subtitle">Narrow to the files that matter.</span>
          </div>
          <div className="field">
            <label htmlFor="days">Older than (days)</label>
            <input id="days" type="number" placeholder="30" />
          </div>
          <label className="toggle">
            <input type="checkbox" />
            <span>Include hidden files</span>
          </label>
          <div className="field">
            <label htmlFor="size">Larger than (MB)</label>
            <input id="size" type="number" placeholder="100" />
          </div>
          <div className="panel-actions">
            <button className="button" type="button">
              Apply filters
            </button>
          </div>
        </section>

        <section className="panel panel-results">
          <div className="panel-header">
            <div>
              <h2>Results</h2>
              <p className="panel-subtitle">Files that match your filters.</p>
            </div>
            <div className="panel-actions">
              <button className="button danger" type="button">
                Move to Trash
              </button>
              <button className="button ghost" type="button">
                Delete permanently
              </button>
            </div>
          </div>
          <div className="results-table">
            <div className="table-row table-header">
              <span>Name</span>
              <span>Size</span>
              <span>Last modified</span>
              <span>Path</span>
            </div>
            <div className="table-row table-empty">
              <span>No scan results yet. Pick a folder to begin.</span>
            </div>
          </div>
        </section>
      </div>

      <footer className="app-footer">
        Tip: start with a small folder while you learn the workflow.
      </footer>
    </div>
  );
}

export default App;
