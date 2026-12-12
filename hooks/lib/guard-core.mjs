import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const HOME = os.homedir();

export const DEFAULT_BLOCKED_PATTERNS = [
  /(^|\/)docs-state-work(\/|$)/i,
  /(^|\/)\.env(\.[^/]+)?$/i,
  /\.p12$/i,
  /(^|\/)tsconfig\.build\.tsbuildinfo$/i,
  /(^|\/)\.omc(\/|$)/i,
  /(^|\/)\.athen-guard\.local\.json$/i,
  /(^|\/)athen-secrets(\/|$)/i,
];

const ENV_ALLOWLIST = /(^|\/)\.env\.(example|sample|template)$/i;

export const SECRET_PATTERNS = [
  { label: 'GitHub Token (classic/OAuth)', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: 'GitHub Fine-Grained PAT', regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { label: 'Google OAuth Access Token', regex: /\bya29\.[A-Za-z0-9\-_]{20,}\b/ },
  { label: 'Google API Key', regex: /\bAIza[0-9A-Za-z\-_]{30,}\b/ },
  { label: 'OAuth Refresh Token', regex: /"refresh_token"\s*:\s*"[^"\s]{15,}"/ },
  { label: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |)?PRIVATE KEY-----/ },
  { label: 'API Secret Key (sk-)', regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { label: 'Slack Token', regex: /\bxox[baprs]-[A-Za-z0-9\-]{10,}\b/ },
];

const TOKEN_POLICY_REGEX =
  /lock-secrets|\.secret|chmod\s+600|owner-only|\/opt\/projects\/\.env|token\s+storage|secret\s+vault|credential|เก็บ\s*(token|secret|ความลับ)/i;

export function normPath(p) {
  if (!p) return '';
  let expanded = p.trim().replace(/^["']|["']$/g, '');
  if (expanded === '~' || expanded.startsWith('~/') || expanded.startsWith('~\\')) {
    expanded = path.join(HOME, expanded.slice(2));
  }
  return expanded.replace(/\\/g, '/').replace(/\/+$/, '');
}

export function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

export function loadConfigs(cwd) {
  const localPath = process.env.ATHEN_GUARD_CONFIG
    ? normPath(process.env.ATHEN_GUARD_CONFIG)
    : path.join(HOME, '.athen-guard.local.json');
  const localCfg = readJsonSafe(localPath) || {};
  const projectCfg = cwd ? readJsonSafe(path.join(cwd, '.athen-guard.json')) || {} : {};
  return { localCfg, projectCfg, localPath };
}

export function detectMachineRules() {
  const candidates = [];
  if (process.env.ATHEN_MACHINE_RULES_PATH) {
    candidates.push(normPath(process.env.ATHEN_MACHINE_RULES_PATH));
  } else {
    candidates.push('/opt/projects/rawinlab-bootstrap/CLAUDE.md');
    candidates.push(path.join(HOME, 'server_rules.md'));
  }

  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const content = fs.readFileSync(filePath, 'utf8');
      if (content.includes('Default Machine Rules (Fallback — dev-29 Baseline)')) {
        return { mode: 'fallback_dev29', path: filePath, hasTokenPolicy: true };
      }
      const hasTokenPolicy = TOKEN_POLICY_REGEX.test(content);
      return {
        mode: hasTokenPolicy ? 'central_with_token_policy' : 'central_without_token_policy',
        path: filePath,
        hasTokenPolicy,
      };
    } catch {
      // Ignore unreadable candidate and check next
    }
  }
  return { mode: 'fallback_dev29', path: null, hasTokenPolicy: false };
}

function globToRegex(pattern) {
  const clean = normPath(pattern);
  const escaped = clean
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '<<GLOBSTAR>>')
    .replace(/\*/g, '[^/]*')
    .replace(/<<GLOBSTAR>>/g, '.*');
  return new RegExp(`(^|/)${escaped}(/|$)`, 'i');
}

export function matchesProtectedPath(targetPath, protectedPaths = []) {
  const target = normPath(targetPath).toLowerCase();
  if (!target) return null;
  for (const raw of protectedPaths) {
    if (!raw || typeof raw !== 'string') continue;
    const rule = normPath(raw).toLowerCase();
    if (rule.includes('*')) {
      if (globToRegex(rule).test(target)) return raw;
    } else if (target === rule || target.startsWith(`${rule}/`) || target.endsWith(`/${rule}`)) {
      return raw;
    }
  }
  return null;
}

export function isBlockedCommitFile(filePath, extraPatterns = []) {
  const normalized = normPath(filePath);
  if (!normalized || ENV_ALLOWLIST.test(normalized)) return false;
  if (DEFAULT_BLOCKED_PATTERNS.some((rx) => rx.test(normalized))) return true;
  for (const pat of extraPatterns) {
    if (!pat || typeof pat !== 'string') continue;
    if (globToRegex(pat).test(normalized)) return true;
  }
  return false;
}

export function scanForSecrets(text, extraPatterns = []) {
  if (!text || typeof text !== 'string') return null;
  for (const { label, regex } of SECRET_PATTERNS) {
    if (regex.test(text)) return label;
  }
  for (const raw of extraPatterns) {
    if (!raw || typeof raw !== 'string' || raw.length < 4) continue;
    if (text.includes(raw)) return `Custom secret pattern (${raw.slice(0, 6)}...)`;
  }
  return null;
}

export function getGitInfo(cwd) {
  if (!cwd) return { isRepo: false, user: '', branch: '' };
  const run = (args) => {
    try {
      return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return '';
    }
  };
  const top = run(['rev-parse', '--show-toplevel']);
  if (!top) return { isRepo: false, user: '', branch: '' };
  return {
    isRepo: true,
    user: run(['config', 'user.name']),
    branch: run(['rev-parse', '--abbrev-ref', 'HEAD']),
  };
}

export function getStagedFiles(cwd) {
  if (!cwd) return [];
  try {
    const out = execFileSync('git', ['diff', '--cached', '--name-only'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

export function getStagedAddedLines(cwd) {
  if (!cwd) return '';
  try {
    const diff = execFileSync('git', ['diff', '--cached', '--unified=0'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 2 * 1024 * 1024,
    });
    return diff
      .split(/\r?\n/)
      .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
      .join('\n');
  } catch {
    return '';
  }
}

export function formatSessionStart(isAgy, message) {
  if (!message) return {};
  if (isAgy) {
    return { injectSteps: [{ systemMessage: { systemMessage: message } }] };
  }
  return {
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: message,
    },
  };
}

export function formatDecision(isAgy, decision, reason) {
  if (decision === 'allow') {
    if (isAgy) return { decision: 'allow' };
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'allow',
      },
    };
  }
  if (isAgy) {
    return { decision, reason };
  }
  const claudeDecision = decision === 'force_ask' ? 'ask' : decision;
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: claudeDecision,
      permissionDecisionReason: reason,
    },
  };
}
