# Smart Cleaner

A desktop app (Tauri) with a React + TypeScript UI and a Rust backend that can:

- Pick a folder
- Scan files
- Filter by: older than X days, hidden, larger than X MB
- Show results in a table
- Move to Trash (safe delete), plus Delete permanently later

## Status

Early setup and scaffolding.

## Setup (macOS)

```sh
git clone <your-repo-url>
cd smart-cleaner
./scripts/install-dependencies-macos.sh
npm install
```

## Run (macOS)

```sh
npm run tauri dev
```

## Stop (macOS)

Press `Ctrl+C` in the terminal running `npm run tauri dev`.

## Cleanup (macOS)

```sh
./scripts/cleanup-macos.sh
```

This removes `node_modules`, `dist`, and `src-tauri/target`.

Notes:
- The app opens in a desktop window (not the browser).
- Use the “Pick folder” button to scan and populate results.
