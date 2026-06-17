// Teardown for the retired local render-worker daemon.
//
// wyren-mcp <= 1.2.x installed a login-time service that ran a local render
// worker connecting to `wss://api.wyren.ai/api/workers/connect`. That route and
// the daemon were removed when rendering moved fully server-side, so the stale
// service now loops forever on a 401 it can never recover from. This module
// removes whatever the old installer registered for the current platform, so a
// plain `npx wyren-mcp@latest` (or `--uninstall`) cleans up older installs.
//
//   macOS   → launchd LaunchAgent  (~/Library/LaunchAgents/ai.wyren.worker.plist)
//   Linux   → systemd --user unit  (~/.config/systemd/user/wyren-worker.service)
//   Windows → Task Scheduler task   (Wyren\WyrenWorker, ONLOGON)
//
// Every step is best-effort: a missing service/log is the common "already gone"
// case, so failures are swallowed rather than thrown.

import { execFileSync } from 'child_process';
import { existsSync, rmSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const SERVICE_LABEL = 'ai.wyren.worker';
const WORKER_LOG_PATH = join(homedir(), '.wyren', 'worker.log');

const SYSTEMD_UNIT_PATH = join(homedir(), '.config', 'systemd', 'user', 'wyren-worker.service');
const LAUNCHD_PLIST_PATH = join(homedir(), 'Library', 'LaunchAgents', `${SERVICE_LABEL}.plist`);
const WIN_TASK_NAME = 'Wyren\\WyrenWorker';

function runSoft(cmd, args) {
  try {
    execFileSync(cmd, args, { stdio: 'pipe' });
  } catch {
    /* tool missing or nothing to do */
  }
}

function removeLinux() {
  const had = existsSync(SYSTEMD_UNIT_PATH);
  runSoft('systemctl', ['--user', 'disable', '--now', 'wyren-worker.service']);
  if (existsSync(SYSTEMD_UNIT_PATH)) rmSync(SYSTEMD_UNIT_PATH);
  runSoft('systemctl', ['--user', 'daemon-reload']);
  return { removed: had, details: `systemd unit ${SYSTEMD_UNIT_PATH}` };
}

function removeMac() {
  const had = existsSync(LAUNCHD_PLIST_PATH);
  if (had) {
    runSoft('launchctl', ['unload', '-w', LAUNCHD_PLIST_PATH]);
    rmSync(LAUNCHD_PLIST_PATH);
  }
  return { removed: had, details: `launchd agent ${LAUNCHD_PLIST_PATH}` };
}

function removeWindows() {
  // schtasks has no cheap "exists?" check, so attempt teardown unconditionally
  // and report removed only when the delete succeeds.
  runSoft('schtasks', ['/End', '/TN', WIN_TASK_NAME]);
  let removed = false;
  try {
    execFileSync('schtasks', ['/Delete', '/F', '/TN', WIN_TASK_NAME], { stdio: 'pipe' });
    removed = true;
  } catch {
    /* task not present / already removed */
  }
  return { removed, details: `scheduled task ${WIN_TASK_NAME}` };
}

/**
 * Remove the login-time worker service left by older wyren-mcp installs for the
 * current platform. Best-effort; returns `{ removed, details }` so the caller
 * can print an accurate notice (and stay silent when nothing was found).
 */
export function removeStaleWorker() {
  switch (process.platform) {
    case 'linux':
      return removeLinux();
    case 'darwin':
      return removeMac();
    case 'win32':
      return removeWindows();
    default:
      return { removed: false, details: `unsupported platform ${process.platform}` };
  }
}

/** Delete `~/.wyren/worker.log` (the dead daemon's unbounded log). Best-effort. */
export function truncateWorkerLog() {
  if (existsSync(WORKER_LOG_PATH)) {
    try {
      rmSync(WORKER_LOG_PATH);
    } catch {
      /* locked / permission — leave it */
    }
  }
}
