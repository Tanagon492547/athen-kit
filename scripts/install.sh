#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

CLAUDE_DIR="${HOME}/.claude/skills"
AGY_DIR="${HOME}/.gemini/config/skills"
WITH_AGY=false
INIT_MACHINE_RULES=false
MACHINE_RULES_PATH="${HOME}/server_rules.md"
INIT_GUARD_CONFIG=false
GUARD_CONFIG_PATH="${HOME}/.athen-guard.local.json"
UNINSTALL=false

SKILLS=("athen-pm" "athen-dev")

usage() {
  cat <<'EOF'
Usage: install.sh [options]

Install athen-kit skills (athen-pm, athen-dev) via symlinks so `git pull` updates automatically.

Options:
  --claude-dir <dir>           Target Claude skills directory (default: ~/.claude/skills)
                               Example: --claude-dir ~/.claude-acct/glm/skills
  --agy-dir <dir>              Target Antigravity skills directory (default: ~/.gemini/config/skills)
  --with-agy                   Also install symlinks into Antigravity skills directory
  --init-machine-rules [path]  Bootstrap fallback machine rules if target does not exist
                               (default: ~/server_rules.md)
  --init-guard-config [path]   Bootstrap personal lane/token guard config with chmod 600
                               (default: ~/.athen-guard.local.json)
  --uninstall                  Remove symlinks pointing to this athen-kit repo
  -h, --help                   Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --claude-dir)
      CLAUDE_DIR="$2"
      shift 2
      ;;
    --agy-dir)
      AGY_DIR="$2"
      WITH_AGY=true
      shift 2
      ;;
    --with-agy)
      WITH_AGY=true
      shift
      ;;
    --init-machine-rules)
      INIT_MACHINE_RULES=true
      if [[ $# -gt 1 && "$2" != -* ]]; then
        MACHINE_RULES_PATH="$2"
        shift 2
      else
        shift
      fi
      ;;
    --init-guard-config)
      INIT_GUARD_CONFIG=true
      if [[ $# -gt 1 && "$2" != -* ]]; then
        GUARD_CONFIG_PATH="$2"
        shift 2
      else
        shift
      fi
      ;;
    --uninstall)
      UNINSTALL=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

link_skills() {
  local target_dir="$1"
  mkdir -p "$target_dir"
  for skill in "${SKILLS[@]}"; do
    local src="${REPO_DIR}/skills/${skill}"
    local dst="${target_dir}/${skill}"
    if [[ -L "$dst" ]]; then
      rm -f "$dst"
    elif [[ -e "$dst" ]]; then
      echo "[SKIP] ${dst} exists and is not a symlink. Remove it manually to replace."
      continue
    fi
    ln -s "$src" "$dst"
    echo "[OK] Linked ${dst} -> ${src}"
  done
}

unlink_skills() {
  local target_dir="$1"
  for skill in "${SKILLS[@]}"; do
    local dst="${target_dir}/${skill}"
    if [[ -L "$dst" ]]; then
      local link_target
      link_target="$(readlink "$dst")"
      if [[ "$link_target" == "${REPO_DIR}/skills/${skill}" ]]; then
        rm -f "$dst"
        echo "[REMOVED] ${dst}"
      fi
    fi
  done
}

if [[ "$UNINSTALL" == true ]]; then
  unlink_skills "$CLAUDE_DIR"
  unlink_skills "$AGY_DIR"
  exit 0
fi

link_skills "$CLAUDE_DIR"

if [[ "$WITH_AGY" == true || -d "${HOME}/.gemini/config" ]]; then
  link_skills "$AGY_DIR"
fi

if [[ "$INIT_MACHINE_RULES" == true ]]; then
  local_src="${REPO_DIR}/references/default-machine-rules.md"
  if [[ -e "$MACHINE_RULES_PATH" ]]; then
    echo "[SKIP] Machine rules already exist at ${MACHINE_RULES_PATH} (not overwritten)."
  else
    mkdir -p "$(dirname "$MACHINE_RULES_PATH")"
    cp "$local_src" "$MACHINE_RULES_PATH"
    echo "[OK] Initialized fallback machine rules at ${MACHINE_RULES_PATH}"
  fi
fi

if [[ "$INIT_GUARD_CONFIG" == true ]]; then
  guard_src="${REPO_DIR}/templates/athen-guard.local.json.template"
  secrets_dir="${HOME}/.config/athen-secrets"
  mkdir -p "$secrets_dir"
  chmod 700 "$secrets_dir" 2>/dev/null || true
  if [[ -e "$GUARD_CONFIG_PATH" ]]; then
    echo "[SKIP] Guard config already exists at ${GUARD_CONFIG_PATH} (not overwritten)."
  else
    mkdir -p "$(dirname "$GUARD_CONFIG_PATH")"
    cp "$guard_src" "$GUARD_CONFIG_PATH"
    chmod 600 "$GUARD_CONFIG_PATH" 2>/dev/null || true
    echo "[OK] Initialized personal guard config at ${GUARD_CONFIG_PATH} (chmod 600)"
    echo "     Edit ownerLane, author, gitUser, and protectedPaths for your lane."
  fi
fi

echo "Done! athen-kit is ready (athen-pm, athen-dev)."
