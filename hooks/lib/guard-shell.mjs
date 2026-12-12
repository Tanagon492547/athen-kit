import {
  formatDecision,
  getGitInfo,
  getStagedAddedLines,
  getStagedFiles,
  isBlockedCommitFile,
  matchesProtectedPath,
  scanForSecrets,
} from './guard-core.mjs';

const SECRET_FILE_HINT =
  /(\.env(\.|$)|\.secret|\.p12$|\.key$|\.pem$|gdrive.*token|git-credentials|athen-secrets)/i;
const DUMP_CMD = /\b(cat|head|tail|less|more|type|get-content|gc|sed|awk|grep|printenv)\b/i;
const PRINT_SECRET_ENV =
  /\b(echo|printf|write-output|write-host)\b[^|;\n]*(\$|env:)[A-Z0-9_]*(TOKEN|SECRET|KEY|PASS|CRED)/i;
const PERM_CMD = /\b(chmod|setfacl|icacls)\b/i;
const SAFE_CHMOD = /\bchmod\s+(-[a-zA-Z]+\s+)*(0?[467]00|u=[rwx]+,go=)\b/;

export function extractCommandTokens(cmd) {
  const matches = cmd.match(/"[^"]+"|'[^']+'|[^\s;&|]+/g) || [];
  return matches.map((t) => t.replace(/^["']|["']$/g, ''));
}

export function checkShellTool(isAgy, cmd, cwd, ctx) {
  const { localCfg, projectCfg, machine, sessionLane, ownerLane } = ctx;
  const protectedPaths = localCfg.protectedPaths || [];
  const blockedPatterns = [
    ...(localCfg.blockedCommitPatterns || []),
    ...(projectCfg.blockedCommitPatterns || []),
  ];
  const tokens = extractCommandTokens(cmd);

  // 1. Protected paths check on command arguments
  for (const tok of tokens) {
    const hit = matchesProtectedPath(tok, protectedPaths);
    if (!hit) continue;
    if (sessionLane && ownerLane && sessionLane !== ownerLane) {
      return formatDecision(
        isAgy,
        'deny',
        `[athen-guard] บล็อกคำสั่ง: Lane "${sessionLane}" ไม่มีสิทธิ์แตะไฟล์ส่วนตัวของ Lane "${ownerLane}" (${hit})`
      );
    }
    if (DUMP_CMD.test(cmd)) {
      return formatDecision(
        isAgy,
        'deny',
        `[athen-guard] บล็อกการพิมพ์ไฟล์ความลับ (${hit}) ออกหน้าจอ/แชท เพื่อป้องกัน Token รั่วไหล`
      );
    }
  }

  // 2. Printing secret env vars or widening secret permissions
  if (PRINT_SECRET_ENV.test(cmd)) {
    return formatDecision(
      isAgy,
      'deny',
      '[athen-guard] บล็อกคำสั่งพิมพ์ค่า Token/Secret จาก Environment Variable ออกหน้าจอ'
    );
  }
  if (PERM_CMD.test(cmd) && SECRET_FILE_HINT.test(cmd) && !SAFE_CHMOD.test(cmd)) {
    return formatDecision(
      isAgy,
      'deny',
      '[athen-guard] ห้ามเปิดสิทธิ์ (chmod/setfacl/icacls) ให้ไฟล์ Secret กว้างกว่า owner-only (600/400/700)'
    );
  }

  // 3. git add check
  if (/\bgit\b.*\badd\b/i.test(cmd)) {
    const addIdx = tokens.findIndex((t) => t === 'add');
    const targets = addIdx >= 0 ? tokens.slice(addIdx + 1).filter((t) => !t.startsWith('-')) : [];
    const blocked = targets.filter((t) => isBlockedCommitFile(t, blockedPatterns));
    if (blocked.length > 0) {
      return formatDecision(
        isAgy,
        'deny',
        `[athen-guard] บล็อก git add ไฟล์ต้องห้าม: ${blocked.join(', ')}`
      );
    }
  }

  // 4. git commit check (staged files + staged secret scan)
  const isCommit = /\bgit\b.*\bcommit\b/i.test(cmd);
  const isPush = /\bgit\b.*\bpush\b/i.test(cmd);
  if (isCommit) {
    const staged = getStagedFiles(cwd);
    const badStaged = staged.filter((f) => isBlockedCommitFile(f, blockedPatterns));
    if (badStaged.length > 0) {
      return formatDecision(
        isAgy,
        'deny',
        `[athen-guard] บล็อก git commit เพราะมีไฟล์ต้องห้ามอยู่ใน staging: ${badStaged.join(', ')}`
      );
    }
    const addedLines = getStagedAddedLines(cwd);
    const secretHit = scanForSecrets(addedLines, localCfg.extraSecretPatterns || []);
    if (secretHit) {
      return formatDecision(
        isAgy,
        'deny',
        `[athen-guard] บล็อก git commit เพราะตรวจพบลายเซ็นความลับ (${secretHit}) ใน staged diff`
      );
    }
  }

  // 5. Force push check
  if (isPush && /(^|\s)(--force|-f|--force-with-lease)(\s|$)/.test(cmd)) {
    return formatDecision(
      isAgy,
      isAgy ? 'force_ask' : 'ask',
      '[athen-guard] ตรวจพบคำสั่ง force push — ยืนยันให้เขียนทับประวัติ Git หรือไม่?'
    );
  }

  // 6. Lane & Git identity verification on commit/push
  if (isCommit || isPush) {
    const repoLane = projectCfg.repoLane || '';
    if (repoLane && sessionLane && sessionLane !== repoLane) {
      return formatDecision(
        isAgy,
        'deny',
        `[athen-guard] Session lane "${sessionLane}" ไม่ตรงกับ Repo lane "${repoLane}" — ห้าม commit/push แทน lane อื่น`
      );
    }
    if (machine.mode !== 'central_with_token_policy') {
      const git = getGitInfo(cwd);
      if (!sessionLane) {
        return formatDecision(
          isAgy,
          isAgy ? 'force_ask' : 'ask',
          `[athen-guard] ยังไม่ได้ตั้ง Lane/ATHEN_LANE — Repo นี้ใช้ git user "${git.user || '(unset)'}" บน branch "${git.branch || '?'}" ยืนยันให้รันคำสั่งนี้หรือไม่?`
        );
      }
      if (localCfg.gitUser && git.user && localCfg.gitUser !== git.user) {
        return formatDecision(
          isAgy,
          isAgy ? 'force_ask' : 'ask',
          `[athen-guard] Git user ปัจจุบัน "${git.user}" ไม่ตรงกับ gitUser ของ Lane "${sessionLane}" ("${localCfg.gitUser}") — ยืนยันให้ดำเนินการต่อหรือไม่?`
        );
      }
    }
  }

  return formatDecision(isAgy, 'allow');
}
