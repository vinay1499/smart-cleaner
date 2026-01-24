# Smart Cleaner

A desktop app (Tauri) with a React + TypeScript UI and a Rust backend that can:

- Pick a folder
- Scan files
- Filter by: older than X days, hidden, larger than X MB
- Show results in a table
- Move to Trash (safe delete), plus Delete permanently later

## Status

Early setup and scaffolding.

## Run locally (macOS)

Prereqs:
- Node.js 18+ (or 20/22/24)
- Rust toolchain (`rustup`)
- Xcode Command Line Tools (`xcode-select --install`)

Steps:
```sh
git clone <your-repo-url>
cd smart-cleaner
npm install
npm run tauri dev
```

### One-command setup (macOS)

```sh
./scripts/setup-macos.sh
```

### Stop the app

- In the terminal running `npm run tauri dev`, press `Ctrl+C`.

### Cleanup / undo local setup

```sh
./scripts/cleanup-macos.sh
```

This removes `node_modules`, `dist`, and `src-tauri/target`.

Notes:
- The app opens in a desktop window (not the browser).
- Use the “Pick folder” button to scan and populate results.
