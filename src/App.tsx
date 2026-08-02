import { useMemo, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import logo from "./assets/smart_cleaner_logo.png";
import "./App.css";

type FileEntry = {
  name: string;
  path: string;
  size_bytes: number;
  modified_epoch_ms: number;
  is_hidden: boolean;
  is_dir: boolean;
  permissions: string;
};

type Filters = {
  olderThanDays: string;
  minSizeMb: string;
  includeHidden: boolean;
};

const defaultFilters: Filters = {
  olderThanDays: "",
  minSizeMb: "",
  includeHidden: false,
};

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatDate(epochMs: number) {
  if (!epochMs) return "Unknown";
  return new Date(epochMs).toLocaleString();
}

function permissionGroups(permissions: string) {
  if (permissions.length < 9) {
    return [
      { label: "Owner", value: "---" },
      { label: "Group", value: "---" },
      { label: "Other", value: "---" },
    ];
  }
  return [
    { label: "Owner", value: permissions.slice(0, 3) },
    { label: "Group", value: permissions.slice(3, 6) },
    { label: "Other", value: permissions.slice(6, 9) },
  ];
}

function PermissionCell({ permissions }: { permissions: string }) {
  return (
    <div className="perm-cell">
      {permissionGroups(permissions).map((group) => (
        <div key={group.label} className="perm-group">
          <span className="perm-label">{group.label}</span>
          {group.value.split("").map((flag, index) => (
            <span
              key={`${group.label}-${index}`}
              className={`perm-badge ${flag === "-" ? "off" : "on"}`}
            >
              {flag === "-" ? "–" : flag}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
}

type PageItem = number | "ellipsis";

function getPaginationItems(current: number, total: number): PageItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set<number>();
  pages.add(1);
  pages.add(total);

  let windowStart = Math.max(1, current - 1);
  let windowEnd = Math.min(total, current + 1);

  if (current <= 2) {
    windowStart = 1;
    windowEnd = Math.min(total, 3);
  } else if (current >= total - 1) {
    windowStart = Math.max(1, total - 2);
    windowEnd = total;
  }

  for (let page = windowStart; page <= windowEnd; page += 1) {
    pages.add(page);
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const items: PageItem[] = [];
  for (let index = 0; index < sorted.length; index += 1) {
    const page = sorted[index];
    if (index > 0 && page - sorted[index - 1] > 1) {
      items.push("ellipsis");
    }
    items.push(page);
  }
  return items;
}

function App() {
  const isTauriApp = isTauri();
  const [folderPath, setFolderPath] = useState<string | null>(null);
  const [pathInput, setPathInput] = useState("");
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [results, setResults] = useState<FileEntry[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearchActive = trimmedQuery.length > 0;

  const filteredResults = useMemo(() => {
    if (!trimmedQuery) return results;
    return results.filter(
      (entry) =>
        entry.name.toLowerCase().includes(trimmedQuery) ||
        entry.path.toLowerCase().includes(trimmedQuery)
    );
  }, [results, trimmedQuery]);

  const filteredSize = useMemo(
    () => filteredResults.reduce((sum, entry) => sum + entry.size_bytes, 0),
    [filteredResults]
  );

  const totalSize = useMemo(
    () => results.reduce((sum, entry) => sum + entry.size_bytes, 0),
    [results]
  );

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / pageSize));
  const pageStart = (currentPage - 1) * pageSize;
  const pageResults = filteredResults.slice(pageStart, pageStart + pageSize);
  const allSelected =
    pageResults.length > 0 && pageResults.every((entry) => selected.has(entry.path));
  const paginationItems = getPaginationItems(currentPage, totalPages);

  const updateSearchQuery = (value: string) => {
    setSearchQuery(value);
    setSelected(new Set());
    setCurrentPage(1);
  };

  const updatePageSize = (value: number) => {
    setPageSize(value);
    setCurrentPage(1);
  };

  const handlePickFolder = async () => {
    setError("");
    if (!isTauriApp) {
      setError("Folder picker is only available in the Tauri app.");
      return;
    }
    try {
      const picked = await open({ directory: true, multiple: false });
      if (!picked || Array.isArray(picked)) {
        return;
      }
      setFolderPath(picked);
      setPathInput(picked);
      setResults([]);
      setSelected(new Set());
      setSearchQuery("");
      setCurrentPage(1);
      setStatus("Folder selected. Scanning...");
      await handleScan(picked);
    } catch (err) {
      setError(`Failed to open folder picker: ${String(err)}`);
    }
  };

  const handleScan = async (overrideFolder?: string) => {
    const targetFolder =
      typeof overrideFolder === "string" ? overrideFolder : folderPath;
    if (!targetFolder) {
      setError("Pick a folder before scanning.");
      return;
    }
    setError("");
    setIsScanning(true);
    try {
      const args = {
        folder: targetFolder,
        olderThanDays: parseOptionalNumber(filters.olderThanDays),
        includeHidden: filters.includeHidden,
        minSizeMb: parseOptionalNumber(filters.minSizeMb),
      };
      const files = (await invoke("scan_files", args)) as FileEntry[];
      setResults(files);
      setSelected(new Set());
      setSearchQuery("");
      setCurrentPage(1);
      setStatus(`Scan complete. ${files.length} files found.`);
    } catch (err) {
      console.error("Scan failed:", err);
      if (err instanceof Error) {
        setError(err.message);
      } else if (typeof err === "string") {
        setError(err);
      } else {
        setError("Scan failed. Check the console for details.");
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleBack = async () => {
    if (!folderPath) return;
    const parent = folderPath.split("/").slice(0, -1).join("/") || "/";
    await handleOpenFolder(parent);
  };

  const handlePathSubmit = async () => {
    if (!pathInput.trim()) return;
    await handleOpenFolder(pathInput.trim());
  };

  const handleOpenFolder = async (path: string) => {
    setFolderPath(path);
    setPathInput(path);
    setResults([]);
    setSelected(new Set());
    setSearchQuery("");
    setCurrentPage(1);
    setStatus("Opening folder...");
    await handleScan(path);
  };

  const toggleSelection = (path: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set());
      return;
    }
    setSelected((prev) => {
      const next = new Set(prev);
      pageResults.forEach((entry) => next.add(entry.path));
      return next;
    });
  };

  const handleMoveToTrash = async () => {
    if (selected.size === 0) return;
    setError("");
    setIsCleaning(true);
    try {
      const count = (await invoke("move_files_to_trash", {
        paths: Array.from(selected),
      })) as number;
      setResults((prev) => prev.filter((entry) => !selected.has(entry.path)));
      setSelected(new Set());
      setCurrentPage(1);
      setStatus(`Moved ${count} files to Trash.`);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsCleaning(false);
    }
  };

  const handleDeletePermanently = async () => {
    if (selected.size === 0) return;
    const confirmed = window.confirm(
      "Delete permanently? This cannot be undone."
    );
    if (!confirmed) return;
    setError("");
    setIsCleaning(true);
    try {
      const count = (await invoke("delete_files_permanently", {
        paths: Array.from(selected),
      })) as number;
      setResults((prev) => prev.filter((entry) => !selected.has(entry.path)));
      setSelected(new Set());
      setCurrentPage(1);
      setStatus(`Deleted ${count} files permanently.`);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsCleaning(false);
    }
  };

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
          <button className="button primary" type="button" onClick={handlePickFolder}>
            Pick folder
          </button>
          <button
            className="button ghost"
            type="button"
            onClick={() => handleScan()}
            disabled={!folderPath || isScanning}
          >
            {isScanning ? "Scanning..." : "Rescan"}
          </button>
        </div>
      </header>

      <section className="status-bar">
        <div className="status-chip path">
          {folderPath ?? "No folder selected"}
        </div>
        <div className="status-chip">
          {isSearchActive
            ? `${filteredResults.length} of ${results.length} files`
            : `${results.length} files`}
        </div>
        <div className="status-chip">
          {isSearchActive
            ? `${formatBytes(filteredSize)} of ${formatBytes(totalSize)}`
            : formatBytes(totalSize)}
        </div>
      </section>

      <div className="path-bar">
        <input
          className="path-input"
          type="text"
          value={pathInput}
          onChange={(event) => setPathInput(event.target.value)}
          placeholder="Enter a folder path..."
        />
        <button
          className="button"
          type="button"
          onClick={handlePathSubmit}
          disabled={!pathInput.trim()}
        >
          Go
        </button>
      </div>

      {(error || status) && (
        <div className={`status-message ${error ? "error" : ""}`}>
          {error || status}
        </div>
      )}

      <div className="layout">
        <section className="panel panel-filters">
          <div className="panel-title">
            <h2>Filters</h2>
            <span className="panel-subtitle">Narrow to the files that matter.</span>
          </div>
          <div className="field">
            <label htmlFor="days">Older than (days)</label>
            <input
              id="days"
              type="number"
              value={filters.olderThanDays}
              onChange={(event) => {
                const value = (event.target as HTMLInputElement).value;
                setFilters((prev) => ({
                  ...prev,
                  olderThanDays: value,
                }));
              }}
              placeholder="30"
            />
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={filters.includeHidden}
              onChange={(event) => {
                const checked = (event.target as HTMLInputElement).checked;
                setFilters((prev) => ({
                  ...prev,
                  includeHidden: checked,
                }));
              }}
            />
            <span>Include hidden files</span>
          </label>
          <div className="field">
            <label htmlFor="size">Larger than (MB)</label>
            <input
              id="size"
              type="number"
              value={filters.minSizeMb}
              onChange={(event) => {
                const value = (event.target as HTMLInputElement).value;
                setFilters((prev) => ({
                  ...prev,
                  minSizeMb: value,
                }));
              }}
              placeholder="100"
            />
          </div>
          <div className="panel-actions">
            <button
              className="button"
              type="button"
              onClick={() => handleScan()}
              disabled={!folderPath || isScanning}
            >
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
              <button
                className="button ghost"
                type="button"
                onClick={handleBack}
                disabled={!folderPath || folderPath === "/"}
                aria-label="Go back"
              >
                ← Back
              </button>
              <button
                className="button danger"
                type="button"
                onClick={handleMoveToTrash}
                disabled={selected.size === 0 || isCleaning}
              >
                {isCleaning ? "Working..." : "Move to Trash"}
              </button>
              <button
                className="button ghost"
                type="button"
                onClick={handleDeletePermanently}
                disabled={selected.size === 0 || isCleaning}
              >
                Delete permanently
              </button>
            </div>
          </div>
          <div className="results-search">
            <div className="results-search-field">
              <input
                type="search"
                value={searchQuery}
                onChange={(event) =>
                  updateSearchQuery((event.target as HTMLInputElement).value)
                }
                placeholder="Search by name or path…"
                aria-label="Search by name or path"
              />
              {searchQuery && (
                <button
                  className="button ghost results-search-clear"
                  type="button"
                  onClick={() => updateSearchQuery("")}
                  aria-label="Clear search"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="results-search-pagesize">
              <label htmlFor="page-size">Show</label>
              <select
                id="page-size"
                value={pageSize}
                onChange={(event) =>
                  updatePageSize(Number((event.target as HTMLSelectElement).value))
                }
                aria-label="Rows per page"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>entries</span>
            </div>
          </div>
          {isSearchActive && (
            <p className="results-search-count">
              Showing {filteredResults.length} of {results.length}
            </p>
          )}
          <div className="results-table">
            <div className="table-row table-header">
              <span>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  aria-label="Select all"
                />
              </span>
              <span>Name</span>
              <span>Size</span>
              <span>Last modified</span>
              <span>Permissions</span>
              <span>Path</span>
            </div>
            {results.length === 0 ? (
              <div className="table-row table-empty">
                <span>No scan results yet. Pick a folder to begin.</span>
              </div>
            ) : filteredResults.length === 0 ? (
              <div className="table-row table-empty">
                <span>No files match your search.</span>
              </div>
            ) : (
              pageResults.map((entry) => (
                <div className="table-row table-data" key={entry.path}>
                  <span className="checkbox-cell">
                    <input
                      type="checkbox"
                      checked={selected.has(entry.path)}
                      onChange={() => toggleSelection(entry.path)}
                      aria-label={`Select ${entry.name}`}
                    />
                  </span>
                  <span className="name-cell">
                    {entry.is_dir ? (
                      <button
                        className="link-button"
                        type="button"
                        onClick={() => handleOpenFolder(entry.path)}
                      >
                        {entry.name}/
                      </button>
                    ) : (
                      entry.name
                    )}
                  </span>
                  <span>{formatBytes(entry.size_bytes)}</span>
                  <span>{formatDate(entry.modified_epoch_ms)}</span>
                  <PermissionCell permissions={entry.permissions} />
                  <span className="path-cell">{entry.path}</span>
                </div>
              ))
            )}
          </div>
          {filteredResults.length > pageSize && (
            <div className="pagination pagination-numbered">
              <button
                className="button ghost"
                type="button"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
              >
                «
              </button>
              {paginationItems.map((item, index) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${index}`}
                    className="pagination-ellipsis"
                    aria-hidden="true"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    className={`button ${item === currentPage ? "primary" : "ghost"}`}
                    type="button"
                    onClick={() => setCurrentPage(item)}
                    aria-label={`Page ${item}`}
                    aria-current={item === currentPage ? "page" : undefined}
                  >
                    {item}
                  </button>
                )
              )}
              <button
                className="button ghost"
                type="button"
                onClick={() =>
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                disabled={currentPage === totalPages}
                aria-label="Next page"
              >
                »
              </button>
            </div>
          )}
        </section>
      </div>

      <footer className="app-footer">
        Tip: start with a small folder while you learn the workflow.
      </footer>
    </div>
  );
}

export default App;
