#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const isWin = process.platform === "win32";

function findPowerShell() {
  for (const bin of ["pwsh", "powershell"]) {
    const r = spawnSync(bin, ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.Major"], {
      stdio: "ignore",
    });
    if (r.status === 0) return bin;
  }
  return "powershell";
}

function runAndExit(cmd, cmdArgs) {
  const res = spawnSync(cmd, cmdArgs, { stdio: "inherit" });
  if (res.error) {
    console.error("ERROR:", res.error.message);
    process.exit(1);
  }
  process.exit(res.status ?? 0);
}

if (args.includes("-h") || args.includes("--help")) {
  console.log(`antigravity-codex — Google Antigravity x OpenAI Codex plugin installer

Usage:
  npx antigravity-codex              Install or upgrade the plugin
  npx antigravity-codex --dry-run    Preview planned changes without modifying disk
  npx antigravity-codex --uninstall  Remove the installed plugin cleanly
  npx antigravity-codex doctor       Run environment & installation health check
`);
  process.exit(0);
}

if (args[0] === "doctor") {
  const userHome = process.env.TARGET_HOME || os.homedir();
  const scriptsDir = path.join(userHome, ".gemini", "config", "plugins", "codex-collaborator", "skills", "codex", "scripts");
  if (isWin) {
    const psRunner = path.join(scriptsDir, "run-codex.ps1");
    if (!fs.existsSync(psRunner)) {
      console.error("Plugin not installed yet. Run: npx antigravity-codex");
      process.exit(1);
    }
    runAndExit(findPowerShell(), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", psRunner, "doctor"]);
  } else {
    const shRunner = path.join(scriptsDir, "run-codex.sh");
    if (!fs.existsSync(shRunner)) {
      console.error("Plugin not installed yet. Run: npx antigravity-codex");
      process.exit(1);
    }
    runAndExit("bash", [shRunner, "doctor"]);
  }
}

if (isWin) {
  const psScript = path.join(pkgRoot, "install.ps1");
  const psArgs = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", psScript];
  if (process.env.TARGET_HOME) psArgs.push("-TargetHome", process.env.TARGET_HOME);
  for (const a of args) {
    if (a === "--dry-run" || a === "-DryRun") psArgs.push("-DryRun");
    else if (a === "--uninstall" || a === "-Uninstall") psArgs.push("-Uninstall");
    else {
      console.error(`ERROR: Unknown option '${a}' (expected --dry-run, --uninstall, or doctor)`);
      process.exit(2);
    }
  }
  runAndExit(findPowerShell(), psArgs);
} else {
  const shScript = path.join(pkgRoot, "install.sh");
  runAndExit("bash", [shScript, ...args]);
}
