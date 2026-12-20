#!/bin/bash
# Product Experience Builder: installation for macOS, in one paste (README "Get started", docs/user/INSTALL.md).
#
#   curl -fsSL https://raw.githubusercontent.com/mqasem92/product-experience-builder/main/install.sh | bash
#
# Installs what is missing (Apple's developer tools with Git, Node.js, uv, Claude Code) after one approval, downloads the Builder
# into your home folder (or another folder you type at the question, or $PEB_DIR), runs its setup, and starts Claude Code there
# with "Get started". Safe to run again: what is installed is kept, an existing Builder is completed, never copied twice.
# Maintainers and automated tests: PEB_BRANCH installs a branch; PEB_YES=1 accepts the question; PEB_NO_LAUNCH=1 stops before Claude Code.

install_product_experience_builder() {
  local REPO="https://github.com/mqasem92/product-experience-builder.git" BRANCH="${PEB_BRANCH:-main}" NODE_MAJOR=24
  local LOCAL_BIN="$HOME/.local/bin"
  say() { printf '%s\n' "$1"; }
  title() { printf '\n\033[36m%s\033[0m\n' "$1"; }
  stop_here() { printf '\n\033[33m%s\033[0m\n' "$1"; say 'Run the same command again afterwards: it continues where it stopped.'; }
  has() { command -v "$1" >/dev/null 2>&1; }
  node_ok() { has node && [ "$(node --version | sed 's/^v//; s/\..*//')" -ge "$NODE_MAJOR" ] 2>/dev/null; }
  devtools_ok() { xcode-select -p >/dev/null 2>&1; }
  is_builder() { [ -f "$1/factory/factory.js" ] && [ -f "$1/knowledge/distribution.json" ]; }
  not_empty() { [ -d "$1" ] && [ -n "$(ls -A "$1" 2>/dev/null)" ]; }
  ask() { local a; read -r a </dev/tty; printf '%s' "$a"; }

  if [ "$(uname -s)" != "Darwin" ]; then say 'This installation is for macOS. On Windows, see https://github.com/mqasem92/product-experience-builder#get-started'; return 1; fi
  export PATH="$LOCAL_BIN:/opt/homebrew/bin:/usr/local/bin:$PATH"
  local DIR="${PEB_DIR:-$HOME/product-experience-builder}" missing=() a

  devtools_ok || missing+=("Apple's developer tools (with Git)")
  node_ok || missing+=("Node.js $NODE_MAJOR or newer")
  has uv || missing+=("uv (for the product documentation search)")
  has claude || missing+=("Claude Code")

  title 'Product Experience Builder'
  while true; do
    case "$DIR" in "~"*) DIR="$HOME${DIR#\~}";; esac
    if is_builder "$DIR"; then say "Location: $DIR (already there: it will be completed)"
    elif not_empty "$DIR"; then say "The folder $DIR exists and is not empty. Type another folder below."
    else say "Location: $DIR"; fi
    if [ ${#missing[@]} -gt 0 ]; then say "To install first: $(IFS=,; printf '%s' "${missing[*]}" | sed 's/,/, /g'). macOS may ask for your password."
    else say 'Git, Node.js, uv and Claude Code are already installed.'; fi
    if [ -n "$PEB_YES" ]; then
      if not_empty "$DIR" && ! is_builder "$DIR"; then stop_here "The folder $DIR is not empty."; return 1; fi
      a=""
    else
      printf 'Press Enter to continue, type another folder to install there, or N to cancel: '
      a="$(ask)"
    fi
    case "$a" in [nN]) say 'Cancelled. Nothing was changed.'; return 0;; esac
    if [ -n "$a" ]; then DIR="$a"; continue; fi
    if not_empty "$DIR" && ! is_builder "$DIR"; then continue; fi
    break
  done

  # the prerequisites, each verified
  if ! devtools_ok; then
    title "Installing Apple's developer tools ..."
    xcode-select --install >/dev/null 2>&1
    say 'A window from Apple opened: choose Install and wait until it has finished (several minutes).'
    local waited=0; until devtools_ok; do sleep 5; waited=$((waited + 5)); [ $waited -ge 3600 ] && { stop_here "Apple's developer tools are not installed yet."; return 1; }; done
  fi
  if ! node_ok; then
    title 'Installing Node.js ...'
    if has brew; then brew install node >/dev/null
    else
      local base="https://nodejs.org/dist/latest-v$NODE_MAJOR.x" pkg sum tmp
      pkg="$(curl -fsSL "$base/SHASUMS256.txt" | awk '/\.pkg$/{print $2; exit}')"; sum="$(curl -fsSL "$base/SHASUMS256.txt" | awk '/\.pkg$/{print $1; exit}')"
      tmp="$(mktemp -d)"
      if [ -n "$pkg" ] && curl -fsSL -o "$tmp/$pkg" "$base/$pkg" && [ "$(shasum -a 256 "$tmp/$pkg" | cut -d' ' -f1)" = "$sum" ]; then
        say 'macOS asks for your password to install Node.js.'; sudo installer -pkg "$tmp/$pkg" -target / >/dev/null </dev/tty
      fi
      rm -rf "$tmp"
    fi
    hash -r; node_ok || { stop_here "Node.js $NODE_MAJOR or newer could not be installed automatically. Install the LTS version from https://nodejs.org."; return 1; }
  fi
  if ! has uv; then
    title 'Installing uv ...'
    if has brew; then brew install uv >/dev/null; else curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null 2>&1; fi
    hash -r; has uv || { stop_here 'uv could not be installed automatically. Install it from https://docs.astral.sh/uv.'; return 1; }
  fi
  if ! has claude; then
    title 'Installing Claude Code ...'
    curl -fsSL https://claude.ai/install.sh | bash
    hash -r; has claude || { stop_here 'Claude Code could not be installed automatically. See https://code.claude.com/docs/en/setup.'; return 1; }
  fi
  # Claude Code's and uv's folder on the PATH of new Terminal windows
  if [ -d "$LOCAL_BIN" ] && ! grep -qs '.local/bin' "$HOME/.zprofile"; then printf '\nexport PATH="$HOME/.local/bin:$PATH"\n' >> "$HOME/.zprofile"; fi

  # the Builder
  if ! is_builder "$DIR"; then
    title 'Downloading the Builder ...'
    git clone --quiet --branch "$BRANCH" "$REPO" "$DIR" || true
    is_builder "$DIR" || { stop_here "The download did not complete. Check the internet connection (the address is $REPO)."; return 1; }
  fi
  cd "$DIR" || return 1
  title 'Setting up (a few minutes the first time) ...'
  if ! node factory/factory.js setup >"$DIR/.setup.log" 2>&1; then
    tail -n 12 "$DIR/.setup.log" | sed 's/^/  /'; stop_here "The setup did not finish. Details: $DIR/.setup.log"; return 1
  fi
  say 'Ready.'

  title 'Starting Claude Code'
  say "Folder: $DIR"
  say 'Sign in if asked and confirm that you trust this folder. Claude then guides you through your products and content.'
  say 'Next time: open Terminal, then:'
  say "  cd \"$DIR\""
  say '  claude'
  if [ -z "$PEB_NO_LAUNCH" ]; then exec claude 'Get started' </dev/tty; fi
}
install_product_experience_builder
