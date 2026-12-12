#!/usr/bin/env node
import fs from 'node:fs';
import {
  detectMachineRules,
  formatDecision,
  formatSessionStart,
  getGitInfo,
  loadConfigs,
  matchesProtectedPath,
  normPath,
  scanForSecrets,
} from './lib/guard-core.mjs';
import { checkShellTool } from './lib/guard-shell.mjs';

const WORKFLOW_PATH = /(^|\/)\.github\/workflows(\/|$)/i;
const SCAN_EXEMPT_PATH =
  /(hooks\/(athen-guard|lib\/guard-(core|shell))\.mjs|tests\/test-guard\.mjs|\.template$|\.env\.(example|sample|template)$)/i;

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8').trim();
  } catch {
    return '';
  }
}

function handleSessionStart(isAgy, cwd) {
  const { localCfg } = loadConfigs(cwd);
  const machine = detectMachineRules();
  const git = getGitInfo(cwd);
  const sessionLane = process.env.ATHEN_LANE || localCfg.ownerLane || '';
  const author = localCfg.author || git.user || '';
  const protectedCount = Array.isArray(localCfg.protectedPaths) ? localCfg.protectedPaths.length : 0;
  const gitSummary = git.isRepo ? `${git.user || '(unset)'} @ ${git.branch || 'detached'}` : 'non-git folder';

  const modeNote =
    machine.mode === 'central_with_token_policy'
      ? `พบกฎกลางของเครื่อง (${machine.path}) ที่มีกฎเก็บ Secret แล้ว — ยึดกฎกลางของเครื่อง 100% (Hook ช่วยเฝ้า protectedPaths และกันหลุดเข้า Git เสริมโดยไม่ทับกฎกลาง)`
      : machine.mode === 'central_without_token_policy'
        ? `พบกฎกลางของเครื่อง (${machine.path}) แต่ยังไม่ได้ระบุวิธีเก็บ Token/Secret — ยึดกฎกลางของเครื่องทุกข้อ ห้ามแก้กฎกลาง และเสริมวิธีเก็บ Token ส่วนตัวไว้ในพื้นที่ $HOME เท่านั้น (~/.config/athen-secrets/<lane>/ สิทธิ์ 700/600 + ~/.athen-guard.local.json)`
        : 'ไม่พบกฎกลางของเครื่อง — ใช้ Fallback Machine Rules (references/default-machine-rules.md พื้นฐาน dev-29) + วิธีเก็บ Token ส่วนตัวใน ~/.config/athen-secrets/<lane>/';

  if (machine.mode === 'central_with_token_policy' && sessionLane) {
    return formatSessionStart(
      isAgy,
      `[athen-guard] 🪪 Lane: ${sessionLane}${author ? ` (${author})` : ''} | Git: ${gitSummary} | ${modeNote}`
    );
  }

  if (!sessionLane) {
    return formatSessionStart(
      isAgy,
      [
        `[athen-guard] ${modeNote}`,
        `⚠️ ยังไม่ได้ระบุตัวตน/Lane ใน session นี้ (Git ปัจจุบัน: ${gitSummary})`,
        'ก่อนลงมือแก้โค้ดหรือ commit ให้ถามผู้ใช้สั้นๆ 3 ข้อก่อนเสมอ:',
        '1. รอบนี้ใช้งานใน Lane / ชื่อผู้เขียน (Author) อะไร? (เพื่อตามรอยได้ว่าใครทำอะไร)',
        `2. Git identity ปัจจุบัน (${gitSummary}) ตรงกับตัวตนคนเขียนไหม?`,
        '3. มีไฟล์ Token ส่วนตัวของ Lane นี้ไหม (เช่น Git token / Google Drive token)? ถ้ามีให้ช่วยบันทึก path ลง ~/.athen-guard.local.json (chmod 600 นอก Git) หรือเก็บใน ~/.config/athen-secrets/<lane>/',
      ].join('\n')
    );
  }

  return formatSessionStart(
    isAgy,
    `[athen-guard] ${modeNote}\nต้น session ให้ทักยืนยันตัวตนสั้นๆ 1 บรรทัด: "🪪 Lane: ${sessionLane}${author ? ` (${author})` : ''} | Git: ${gitSummary} | Protected secrets: ${protectedCount} paths — ใช่คุณไหมครับ?" (ถ้าใช่ก็ลุยงานต่อได้เลย)`
  );
}

function checkFileTool(isAgy, kind, filePath, content, ctx) {
  const { localCfg, sessionLane, ownerLane } = ctx;
  const matchedProtected = matchesProtectedPath(filePath, localCfg.protectedPaths || []);

  if (matchedProtected && sessionLane && ownerLane && sessionLane !== ownerLane) {
    return formatDecision(
      isAgy,
      'deny',
      `[athen-guard] บล็อกการ${kind === 'read' ? 'อ่าน' : 'แก้ไข'}: Lane "${sessionLane}" ไม่มีสิทธิ์เข้าถึงไฟล์ส่วนตัวของ Lane "${ownerLane}" (${matchedProtected})`
    );
  }

  if (kind === 'write') {
    if (WORKFLOW_PATH.test(normPath(filePath))) {
      return formatDecision(
        isAgy,
        'ask',
        '[athen-guard] กฎเครื่องไม่อนุญาตให้สร้าง/แก้ GitHub Actions (.github/workflows/*) โดยไม่ได้ขอ — ยืนยันให้ดำเนินการหรือไม่?'
      );
    }
    if (!SCAN_EXEMPT_PATH.test(normPath(filePath))) {
      const secretHit = scanForSecrets(content, localCfg.extraSecretPatterns || []);
      if (secretHit) {
        return formatDecision(
          isAgy,
          'deny',
          `[athen-guard] ตรวจพบลายเซ็นความลับ (${secretHit}) ในเนื้อหาที่จะเขียนลงไฟล์ — บล็อกเพื่อป้องกัน Token รั่วไหล`
        );
      }
    }
  }
  return formatDecision(isAgy, 'allow');
}

function main() {
  if (process.env.ATHEN_HOOK_DISABLED === '1') {
    process.stdout.write('{}\n');
    return;
  }
  const raw = readStdin();
  if (!raw) {
    process.stdout.write('{}\n');
    return;
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.stdout.write('{}\n');
    return;
  }

  const isAgy = Boolean(payload.toolCall || payload.conversationId || payload.workspacePaths);
  const eventName =
    payload.hookEventName ||
    payload.hook_event_name ||
    (payload.toolCall || payload.tool_name ? 'PreToolUse' : 'SessionStart');
  const cwd =
    payload.cwd ||
    (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : '') ||
    process.cwd();

  if (eventName === 'SessionStart') {
    process.stdout.write(`${JSON.stringify(handleSessionStart(isAgy, cwd))}\n`);
    return;
  }

  const { localCfg, projectCfg } = loadConfigs(cwd);
  const machine = detectMachineRules();
  const ownerLane = localCfg.ownerLane || '';
  const sessionLane = process.env.ATHEN_LANE || ownerLane;
  const ctx = { localCfg, projectCfg, machine, ownerLane, sessionLane };

  const toolName = isAgy ? payload.toolCall?.name || '' : payload.tool_name || '';
  const args = isAgy ? payload.toolCall?.args || {} : payload.tool_input || {};

  let result;
  if (toolName === 'run_command' || toolName === 'Bash') {
    result = checkShellTool(isAgy, args.CommandLine || args.command || '', cwd, ctx);
  } else if (toolName === 'write_file' || toolName === 'Write') {
    result = checkFileTool(isAgy, 'write', args.Path || args.file_path || '', args.Content || args.content || '', ctx);
  } else if (toolName === 'edit_file' || toolName === 'Edit') {
    const editsText = Array.isArray(args.Edits) ? args.Edits.map((e) => e.Replacement || '').join('\n') : '';
    result = checkFileTool(isAgy, 'write', args.Path || args.file_path || '', args.Replacement || args.new_string || editsText, ctx);
  } else if (toolName === 'read_file' || toolName === 'Read') {
    result = checkFileTool(isAgy, 'read', args.Path || args.file_path || '', '', ctx);
  } else {
    result = formatDecision(isAgy, 'allow');
  }

  process.stdout.write(`${JSON.stringify(result)}\n`);
}

main();
