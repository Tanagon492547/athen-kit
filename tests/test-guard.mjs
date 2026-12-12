#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GUARD = path.resolve(__dirname, '..', 'hooks', 'athen-guard.mjs');

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'athen-guard-test-'));

function runGuard(payload, envOverrides = {}) {
  const env = { ...process.env };
  delete env.ATHEN_LANE;
  delete env.ATHEN_GUARD_CONFIG;
  delete env.ATHEN_MACHINE_RULES_PATH;
  delete env.ATHEN_HOOK_DISABLED;
  Object.assign(env, envOverrides);

  const out = execFileSync(process.execPath, [GUARD], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env,
  });
  return JSON.parse(out);
}

function makeTempGitRepo(userName = 'Tanagon492547') {
  const dir = fs.mkdtempSync(path.join(tmpBase, 'repo-'));
  execFileSync('git', ['init'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', userName], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
  return dir;
}

const missingRules = path.join(tmpBase, 'nonexistent-rules.md');
const missingCfg = path.join(tmpBase, 'nonexistent-guard.json');

const centralWithToken = path.join(tmpBase, 'central-with-token.md');
fs.writeFileSync(centralWithToken, '# Central Rules\nStore secrets in /opt/projects/.env with chmod 600 and lock-secrets.\n');

const centralWithoutToken = path.join(tmpBase, 'central-no-token.md');
fs.writeFileSync(centralWithoutToken, '# Central Rules\nUse pnpm --filter and keep RAM under 16 GB.\n');

const sampleCfgPath = path.join(tmpBase, 'athen-guard.local.json');
const secretFile = path.join(tmpBase, 'my-gdrive-token.json');
fs.writeFileSync(secretFile, '{"token":"demo"}');
fs.writeFileSync(
  sampleCfgPath,
  JSON.stringify({
    ownerLane: 'intern-athen',
    author: 'Tanagon492547',
    gitUser: 'Tanagon492547',
    protectedPaths: [secretFile, '~/.config/gdrive/token.json'],
    blockedCommitPatterns: ['private-notes/'],
    extraSecretPatterns: ['custom_secret_prefix_'],
  })
);

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

try {
  // 1. SessionStart: no central rules + no local config (Antigravity)
  test('SessionStart (Antigravity) asks 3 identity/lane/token questions when unconfigured', () => {
    const res = runGuard(
      { conversationId: 'c1', workspacePaths: [tmpBase], hookEventName: 'SessionStart', cwd: tmpBase },
      { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: missingCfg }
    );
    const msg = res.injectSteps?.[0]?.systemMessage?.systemMessage || '';
    assert.match(msg, /Fallback Machine Rules/);
    assert.match(msg, /Lane/);
    assert.match(msg, /Token/);
  });

  // 2. SessionStart: configured local guard (Claude Code)
  test('SessionStart (Claude Code) emits 1-line identity check when configured', () => {
    const res = runGuard(
      { session_id: 's1', hook_event_name: 'SessionStart', cwd: tmpBase },
      { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath }
    );
    const msg = res.hookSpecificOutput?.additionalContext || '';
    assert.equal(res.hookSpecificOutput?.hookEventName, 'SessionStart');
    assert.match(msg, /intern-athen/);
    assert.match(msg, /Tanagon492547/);
  });

  // 3. SessionStart: central rules WITH token policy
  test('SessionStart respects central rules WITH token policy', () => {
    const res = runGuard(
      { session_id: 's2', hook_event_name: 'SessionStart', cwd: tmpBase },
      { ATHEN_MACHINE_RULES_PATH: centralWithToken, ATHEN_GUARD_CONFIG: sampleCfgPath }
    );
    const msg = res.hookSpecificOutput?.additionalContext || '';
    assert.match(msg, /มีกฎเก็บ Secret แล้ว/);
    assert.match(msg, /ไม่ทับกฎกลาง/);
  });

  // 4. SessionStart: central rules WITHOUT token policy -> additive $HOME token policy
  test('SessionStart supplements $HOME token storage when central rules lack token policy', () => {
    const res = runGuard(
      { conversationId: 'c2', workspacePaths: [tmpBase], hookEventName: 'SessionStart', cwd: tmpBase },
      { ATHEN_MACHINE_RULES_PATH: centralWithoutToken, ATHEN_GUARD_CONFIG: sampleCfgPath }
    );
    const msg = res.injectSteps?.[0]?.systemMessage?.systemMessage || '';
    assert.match(msg, /ยังไม่ได้ระบุวิธีเก็บ Token\/Secret/);
    assert.match(msg, /athen-secrets/);
    assert.match(msg, /ห้ามแก้กฎกลาง/);
  });

  // 5. Cross-lane read/write/shell on protected path -> deny
  test('PreToolUse denies cross-lane access to protectedPaths (read, write, shell)', () => {
    const env = {
      ATHEN_MACHINE_RULES_PATH: missingRules,
      ATHEN_GUARD_CONFIG: sampleCfgPath,
      ATHEN_LANE: 'dev-other',
    };
    const r1 = runGuard(
      { conversationId: 'c3', toolCall: { name: 'read_file', args: { Path: secretFile } }, cwd: tmpBase },
      env
    );
    assert.equal(r1.decision, 'deny');

    const r2 = runGuard(
      { tool_name: 'Bash', tool_input: { command: `cp "${secretFile}" /tmp/leak.json` }, cwd: tmpBase },
      env
    );
    assert.equal(r2.hookSpecificOutput?.permissionDecision, 'deny');
  });

  // 6. Owner lane cat on protected path & chmod 644 .env -> deny; chmod 600 .env -> allow
  test('PreToolUse blocks dumping protected file & widening chmod, allows chmod 600', () => {
    const env = { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath };
    const rCat = runGuard(
      { tool_name: 'Bash', tool_input: { command: `cat "${secretFile}"` }, cwd: tmpBase },
      env
    );
    assert.equal(rCat.hookSpecificOutput?.permissionDecision, 'deny');

    const rChmodBad = runGuard(
      { conversationId: 'c4', toolCall: { name: 'run_command', args: { CommandLine: 'chmod 644 .env' } }, cwd: tmpBase },
      env
    );
    assert.equal(rChmodBad.decision, 'deny');

    const rChmodGood = runGuard(
      { conversationId: 'c4', toolCall: { name: 'run_command', args: { CommandLine: 'chmod 600 .env' } }, cwd: tmpBase },
      env
    );
    assert.equal(rChmodGood.decision, 'allow');
  });

  // 7. Secret scanner on write_file / Write (GitHub PAT, Google OAuth, custom prefix) without leaking value
  test('PreToolUse Secret Scanner denies tokens on write without echoing secret', () => {
    const env = { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath };
    const fakeGh = 'ghp_' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
    const rGh = runGuard(
      { conversationId: 'c5', toolCall: { name: 'write_file', args: { Path: path.join(tmpBase, 'app.js'), Content: `const t = "${fakeGh}";` } }, cwd: tmpBase },
      env
    );
    assert.equal(rGh.decision, 'deny');
    assert.ok(!rGh.reason.includes(fakeGh), 'Must never echo secret in reason');

    const fakeGoogle = 'ya29.' + 'a0AfH6SMBx1234567890abcdefghij';
    const rGoog = runGuard(
      { tool_name: 'Write', tool_input: { file_path: path.join(tmpBase, 'drive.js'), content: `const g = "${fakeGoogle}";` }, cwd: tmpBase },
      env
    );
    assert.equal(rGoog.hookSpecificOutput?.permissionDecision, 'deny');

    const rCustom = runGuard(
      { tool_name: 'Edit', tool_input: { file_path: path.join(tmpBase, 'cfg.js'), new_string: 'custom_secret_prefix_99999' }, cwd: tmpBase },
      env
    );
    assert.equal(rCustom.hookSpecificOutput?.permissionDecision, 'deny');
  });

  // 8. git add blocked files vs allowed .env.example
  test('PreToolUse blocks git add on .env / docs-state-work and allows .env.example', () => {
    const env = { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath };
    const r1 = runGuard(
      { conversationId: 'c6', toolCall: { name: 'run_command', args: { CommandLine: 'git add docs-state-work/PROJECT-STATE.md' } }, cwd: tmpBase },
      env
    );
    assert.equal(r1.decision, 'deny');

    const r2 = runGuard(
      { conversationId: 'c6', toolCall: { name: 'run_command', args: { CommandLine: 'git add .env; git status' } }, cwd: tmpBase },
      env
    );
    assert.equal(r2.decision, 'deny');

    const r3 = runGuard(
      { conversationId: 'c6', toolCall: { name: 'run_command', args: { CommandLine: 'git add .env.example' } }, cwd: tmpBase },
      env
    );
    assert.equal(r3.decision, 'allow');
  });

  // 9. git commit catches staged .env or staged secret from `git add .`
  test('PreToolUse catches staged .env and staged secret on git commit', () => {
    const env = { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath };
    const repo = makeTempGitRepo();
    fs.writeFileSync(path.join(repo, '.env'), 'API=123\n');
    execFileSync('git', ['add', '.'], { cwd: repo, stdio: 'ignore' });

    const rEnv = runGuard(
      { tool_name: 'Bash', tool_input: { command: 'git commit -m "oops"' }, cwd: repo },
      env
    );
    assert.equal(rEnv.hookSpecificOutput?.permissionDecision, 'deny');

    // Unstage .env and stage a code file with a leaked token
    execFileSync('git', ['rm', '--cached', '.env'], { cwd: repo, stdio: 'ignore' });
    fs.writeFileSync(path.join(repo, 'index.js'), `const k = "ghp_${'X9y8Z7w6V5u4T3s2R1q0P9o8'}";\n`);
    execFileSync('git', ['add', 'index.js'], { cwd: repo, stdio: 'ignore' });
    const rTok = runGuard(
      { conversationId: 'c7', toolCall: { name: 'run_command', args: { CommandLine: 'git commit -m "leak"' } }, cwd: repo },
      env
    );
    assert.equal(rTok.decision, 'deny');
  });

  // 10. git commit without configured lane -> force_ask / ask
  test('PreToolUse asks for confirmation on git commit when lane is unconfigured', () => {
    const repo = makeTempGitRepo('AliceDev');
    fs.writeFileSync(path.join(repo, 'ok.txt'), 'hello\n');
    execFileSync('git', ['add', 'ok.txt'], { cwd: repo, stdio: 'ignore' });
    const rAgy = runGuard(
      { conversationId: 'c8', toolCall: { name: 'run_command', args: { CommandLine: 'git commit -m "ok"' } }, cwd: repo },
      { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: missingCfg }
    );
    assert.equal(rAgy.decision, 'force_ask');
    assert.match(rAgy.reason, /AliceDev/);
  });

  // 11. repoLane mismatch -> deny
  test('PreToolUse denies git commit when sessionLane != repoLane', () => {
    const repo = makeTempGitRepo('Tanagon492547');
    fs.writeFileSync(path.join(repo, '.athen-guard.json'), JSON.stringify({ repoLane: 'intern-athen' }));
    fs.writeFileSync(path.join(repo, 'ok.txt'), 'hello\n');
    execFileSync('git', ['add', 'ok.txt'], { cwd: repo, stdio: 'ignore' });

    const r = runGuard(
      { tool_name: 'Bash', tool_input: { command: 'git commit -m "wrong lane"' }, cwd: repo },
      { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath, ATHEN_LANE: 'dev-other' }
    );
    assert.equal(r.hookSpecificOutput?.permissionDecision, 'deny');
  });

  // 12. GitHub Actions write & git push --force -> ask
  test('PreToolUse asks on .github/workflows write and git push --force', () => {
    const env = { ATHEN_MACHINE_RULES_PATH: missingRules, ATHEN_GUARD_CONFIG: sampleCfgPath };
    const rWf = runGuard(
      { tool_name: 'Write', tool_input: { file_path: path.join(tmpBase, '.github/workflows/ci.yml'), content: 'name: ci' }, cwd: tmpBase },
      env
    );
    assert.equal(rWf.hookSpecificOutput?.permissionDecision, 'ask');

    const rForce = runGuard(
      { conversationId: 'c9', toolCall: { name: 'run_command', args: { CommandLine: 'git push --force origin main' } }, cwd: tmpBase },
      env
    );
    assert.equal(rForce.decision, 'force_ask');
  });

  // 13. ATHEN_HOOK_DISABLED=1 bypasses cleanly
  test('ATHEN_HOOK_DISABLED=1 disables hook cleanly', () => {
    const r = runGuard(
      { tool_name: 'Bash', tool_input: { command: 'git add .env' }, cwd: tmpBase },
      { ATHEN_HOOK_DISABLED: '1' }
    );
    assert.deepEqual(r, {});
  });

  console.log(`\nAll ${passed} tests passed!`);
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
