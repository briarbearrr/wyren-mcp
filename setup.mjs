#!/usr/bin/env node

import { execFileSync } from 'child_process';
import { cpSync, existsSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { removeStaleWorker, truncateWorkerLog } from './lib/cleanup.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MCP_URL = 'https://api.wyren.ai/mcp';

const args = process.argv.slice(2);
const isUninstall = args.includes('--uninstall') || args.includes('--teardown');
const isGlobal = args.includes('-g') || args.includes('--global');
const scope = isGlobal ? 'user' : 'local';

if (isUninstall) {
  runUninstall();
} else {
  runSetup();
}

// ---------------------------------------------------------------------------

function runUninstall() {
  console.log('\n  Wyren MCP — uninstall\n');
  const { removed } = removeStaleWorker();
  truncateWorkerLog();
  console.log(
    removed
      ? '  Removed the local render worker left by an earlier version.'
      : '  No local render worker found (nothing to remove).',
  );
  console.log('  Rendering runs server-side now — no local worker is needed.');
  console.log('  Your login key at ~/.wyren/config.json is left in place.');
  console.log('  The MCP server + skill stay installed; remove with `claude mcp remove wyren`.\n');
}

function runSetup() {
  console.log('\n  Wyren MCP Setup\n');
  console.log(`  Scope: ${isGlobal ? 'global (all projects)' : 'local (this project)'}\n`);

  // Step 1: Add MCP server to Claude Code
  console.log('  [1/2] Adding Wyren MCP server...');
  try {
    execFileSync(
      'claude',
      ['mcp', 'add', '--transport', 'http', '--scope', scope, 'wyren', MCP_URL],
      { stdio: 'pipe' },
    );
    console.log('         MCP server added.');
  } catch {
    console.log('         MCP server already configured or claude CLI not found.');
    console.log(
      `         Manual: claude mcp add --transport http --scope ${scope} wyren ${MCP_URL}`,
    );
  }

  // Step 2: Copy skill files
  console.log('  [2/2] Installing Wyren skill...');
  const skillSrc = join(__dirname, 'skills', 'wyren');
  const skillDest = isGlobal
    ? join(homedir(), '.claude', 'skills', 'wyren')
    : join(process.cwd(), '.claude', 'skills', 'wyren');

  if (!existsSync(skillSrc)) {
    console.error('         Skill files not found. Skipping skill install.');
  } else {
    mkdirSync(skillDest, { recursive: true });
    cpSync(skillSrc, skillDest, { recursive: true });
    console.log(`         Skill installed to ${skillDest}`);
  }

  // Clean up the retired local render worker from older installs (<= 1.2.x).
  // Rendering moved fully server-side, so the old login-time worker can only
  // loop on a 401 it can never recover from. Silent when there's nothing to do.
  const { removed } = removeStaleWorker();
  if (removed) {
    truncateWorkerLog();
    console.log(
      '\n  Removed a stale local render worker from an earlier version —\n' +
        '  rendering now runs server-side, no local worker needed.',
    );
  }

  console.log('\n  Done! Start Claude Code and the Wyren tools will be available.');
  console.log(
    `  Tip: run with ${isGlobal ? '' : '--global (-g) for all projects, or without flag for '}project-only.\n`,
  );
}
