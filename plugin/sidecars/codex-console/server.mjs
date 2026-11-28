import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";

const CODEX_DIR = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const STATUS_FILE = path.join(CODEX_DIR, "antigravity-codex-status.json");
const CONFIG_FILE = path.join(CODEX_DIR, "config.toml");
const HTML_PATH = new URL("./index.html", import.meta.url);

let cachedAuth = { checkedAt: 0, loggedIn: null, text: "检测中..." };

function readHtml() {
  return fs.readFileSync(HTML_PATH, "utf8");
}

function execAsync(cmd, args, timeoutMs = 2500) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 256 * 1024 }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        stdout: (stdout || "").toString().trim(),
        stderr: (stderr || "").toString().trim(),
      });
    });
  });
}

function readTomlDefaults() {
  const defaults = { model: "", effort: "", tier: "" };
  try {
    const raw = fs.readFileSync(CONFIG_FILE, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith("[")) break;
      const mModel = trimmed.match(/^model\s*=\s*"([^"]+)"/);
      if (mModel) defaults.model = mModel[1];
      const mEff = trimmed.match(/^model_reasoning_effort\s*=\s*"([^"]+)"/);
      if (mEff) defaults.effort = mEff[1];
      const mTier = trimmed.match(/^service_tier\s*=\s*"([^"]+)"/);
      if (mTier) defaults.tier = mTier[1];
    }
  } catch {}
  return defaults;
}

function readStatusFile() {
  try {
    if (!fs.existsSync(STATUS_FILE)) return null;
    return JSON.parse(fs.readFileSync(STATUS_FILE, "utf8"));
  } catch {
    return null;
  }
}

async function checkCodexAuth() {
  const now = Date.now();
  if (now - cachedAuth.checkedAt < 30_000 && cachedAuth.loggedIn !== null) {
    return cachedAuth;
  }
  const extraPaths = [
    "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex",
    "/opt/homebrew/bin/codex",
    "/usr/local/bin/codex",
  ];
  let res = await execAsync("codex", ["login", "status"]);
  if (!res.ok && !res.stdout && !res.stderr) {
    for (const p of extraPaths) {
      if (fs.existsSync(p)) {
        res = await execAsync(p, ["login", "status"]);
        break;
      }
    }
  }
  const combined = [res.stdout, res.stderr].filter(Boolean).join(" ").trim();
  const loggedIn = res.ok && /logged in/i.test(combined);
  cachedAuth = {
    checkedAt: now,
    loggedIn,
    text: loggedIn ? combined : (combined || "未检测到 Codex CLI 或尚未登录"),
  };
  return cachedAuth;
}

async function checkDesktopLock() {
  if (process.platform === "win32") {
    const res = await execAsync("powershell", [
      "-NoProfile",
      "-Command",
      "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'codex.*app-server' } | Select-Object -ExpandProperty CommandLine",
    ]);
    const lines = res.stdout ? res.stdout.split(/\r?\n/).filter(Boolean) : [];
    const holders = new Set();
    for (const line of lines) {
      if (/[\\/]ChatGPT[\\/]/i.test(line)) holders.add("ChatGPT");
      else if (/[\\/]Codex[\\/]/i.test(line)) holders.add("Codex");
      else holders.add("独立 app-server");
    }
    return { active: lines.length > 0, holders: [...holders], count: lines.length };
  }

  const res = await execAsync("ps", ["-eo", "args="]);
  const lines = res.stdout
    .split(/\r?\n/)
    .filter((l) => /(^|\/|")codex("|\s|$).*app-server/.test(l) && !/grep/.test(l));
  const holders = new Set();
  for (const line of lines) {
    if (/Codex\.app/.test(line)) holders.add("Codex.app");
    else if (/ChatGPT\.app/.test(line)) holders.add("ChatGPT.app");
    else holders.add("独立 app-server");
  }
  return { active: lines.length > 0, holders: [...holders], count: lines.length };
}

async function buildPayload() {
  const [auth, lock] = await Promise.all([checkCodexAuth(), checkDesktopLock()]);
  const defaults = readTomlDefaults();
  const state = readStatusFile();
  return {
    now: Math.floor(Date.now() / 1000),
    defaults,
    state,
    auth,
    lock,
  };
}

async function start() {
  if (process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN && process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) {
    try {
      const { SidecarApp } = await import("sidecar_sdk");
      const app = new SidecarApp();
      app.page("/", () => readHtml());
      app.api("/api/status", async () => buildPayload(), "GET");
      app.api("/healthz", () => ({ ok: true }), "GET");
      await app.run();
      return;
    } catch (err) {
      console.error("[codex-console] sidecar_sdk init failed, falling back to standalone HTTP:", err?.message || err);
    }
  }

  const PORT = Number(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.PORT || 18765);
  const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/api/status" || urlPath.endsWith("/api/status")) {
      const payload = await buildPayload();
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      res.end(JSON.stringify(payload));
      return;
    }
    if (urlPath === "/healthz" || urlPath.endsWith("/healthz")) {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("ok");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(readHtml());
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log("Codex Console standalone listening on http://127.0.0.1:" + PORT);
  });
}

start();
