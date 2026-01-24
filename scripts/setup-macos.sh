#!/usr/bin/env bash
set -euo pipefail

bold() { printf "\n\033[1m%s\033[0m\n" "$1"; }

bold "Smart Cleaner macOS setup"

if ! xcode-select -p >/dev/null 2>&1; then
  bold "Installing Xcode Command Line Tools"
  xcode-select --install || true
  echo "If prompted, finish the installer and re-run this script."
  exit 0
fi

if ! command -v brew >/dev/null 2>&1; then
  bold "Homebrew not found"
  echo "Install Homebrew first: https://brew.sh"
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  bold "Installing Node.js (brew)"
  brew install node
fi

if ! command -v rustc >/dev/null 2>&1; then
  bold "Installing Rust (rustup)"
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
  if [[ -f "$HOME/.cargo/env" ]]; then
    # shellcheck disable=SC1090
    source "$HOME/.cargo/env"
  fi
fi

bold "Installing npm dependencies"
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
APP_ROOT="$SCRIPT_DIR/.."
cd "$APP_ROOT"

npm install

bold "Setup complete"
echo "Run the app with: npm run tauri dev"
