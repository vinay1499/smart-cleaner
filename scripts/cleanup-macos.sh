#!/usr/bin/env bash
set -euo pipefail

bold() { printf "\n\033[1m%s\033[0m\n" "$1"; }

bold "Smart Cleaner cleanup (macOS)"

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
APP_ROOT="$SCRIPT_DIR/.."
cd "$APP_ROOT"

bold "Removing node_modules and build outputs"
rm -rf node_modules dist src-tauri/target

bold "Cleanup complete"
echo "Note: this does not uninstall Homebrew, Node, Rust, or Xcode tools."
