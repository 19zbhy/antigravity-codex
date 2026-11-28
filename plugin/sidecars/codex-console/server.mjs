import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";

const CODEX_DIR = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const STATUS_FILE = path.join(CODEX_DIR, "antigravity-codex-status.json");
const CONFIG_FILE = path.join(CODEX_DIR, "config.toml");

let cachedAuth = { checkedAt: 0, loggedIn: null, text: "检测中..." };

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

const HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Codex 控制台</title>
<script src="/preload.js"></script>
<style>
  :root {
    --bg: var(--background, #f7f3e8);
    --surface: #fffdf7;
    --muted: #f0ead9;
    --border: #e3dbc7;
    --ink: var(--foreground, #1e2722);
    --ink-soft: #5b6860;
    --accent: #b85328;
    --green-bg: #e5f3ea;
    --green-ink: #157342;
    --amber-bg: #fef3c7;
    --amber-ink: #92400e;
    --red-bg: #fee2e2;
    --red-ink: #991b1b;
    --code-bg: #1c221f;
    --code-ink: #eaf2ec;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: var(--background, #15191d);
      --surface: #1d2329;
      --muted: #262e36;
      --border: #313b45;
      --ink: var(--foreground, #eef2f6);
      --ink-soft: #9aa7b4;
      --accent: #e07a52;
      --green-bg: #123322;
      --green-ink: #4ade80;
      --amber-bg: #3b2a10;
      --amber-ink: #fbbf24;
      --red-bg: #3b1518;
      --red-ink: #f87171;
      --code-bg: #101418;
      --code-ink: #d8e4dc;
    }
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: var(--bg);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "SF Pro Display", sans-serif;
    padding: 14px !important;
    font-size: 13px;
    line-height: 1.5;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 700;
    font-size: 14.5px;
  }
  .icon-btn {
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--ink-soft);
    border-radius: 8px;
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .icon-btn:hover { color: var(--ink); border-color: var(--accent); }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 13px 14px;
    margin-bottom: 10px;
  }
  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .card-title {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--ink-soft);
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 700;
  }
  .pill.green { background: var(--green-bg); color: var(--green-ink); }
  .pill.amber { background: var(--amber-bg); color: var(--amber-ink); }
  .pill.red { background: var(--red-bg); color: var(--red-ink); }
  .pill.gray { background: var(--muted); color: var(--ink-soft); }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .chip {
    background: var(--muted);
    color: var(--ink);
    padding: 3px 8px;
    border-radius: 7px;
    font-size: 12px;
    font-weight: 600;
  }
  .kv {
    display: grid;
    grid-template-columns: 56px 1fr;
    gap: 4px 8px;
    font-size: 12.5px;
  }
  .kv .k { color: var(--ink-soft); }
  .kv .v { font-weight: 600; word-break: break-all; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; }
  .actions { display: flex; gap: 8px; margin-top: 10px; }
  .action-btn {
    flex: 1;
    border: 1px solid var(--border);
    background: var(--muted);
    color: var(--ink);
    border-radius: 9px;
    padding: 6px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
    transition: all 0.14s ease;
  }
  .action-btn:hover { border-color: var(--accent); color: var(--accent); }
  .action-btn:disabled { opacity: 0.6; cursor: wait; }
  details { margin-top: 8px; }
  summary {
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
    user-select: none;
  }
  pre {
    margin-top: 6px;
    background: var(--code-bg);
    color: var(--code-ink);
    border-radius: 10px;
    padding: 10px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    line-height: 1.5;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 180px;
  }
  .empty { color: var(--ink-soft); font-size: 12.5px; }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <svg viewBox="0 0 128 128" width="22" height="22" fill="none">
        <defs>
          <linearGradient id="ag" x1="50%" y1="10%" x2="50%" y2="100%">
            <stop offset="0%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#2563EB"/>
          </linearGradient>
          <radialGradient id="ag-y" cx="50%" cy="13%" r="28%">
            <stop offset="0%" stop-color="#FACC15"/><stop offset="100%" stop-color="#FB923C" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="cx" x1="28%" y1="6%" x2="72%" y2="96%">
            <stop offset="0%" stop-color="#D8CCFF"/><stop offset="100%" stop-color="#2628E8"/>
          </linearGradient>
        </defs>
        <path d="M13 88 C23 76 34 45 45 23 C51 11.5 57.5 8 64 8 C70.5 8 77 11.5 83 23 C94 45 105 76 115 88 C119 92.5 114.5 98 108 94.5 C96 88 89 67 80 55.5 C75 49 70 46 64 46 C58 46 53 49 48 55.5 C39 67 32 88 20 94.5 C13.5 98 9 92.5 13 88 Z" fill="url(#ag)"/>
        <path d="M13 88 C23 76 34 45 45 23 C51 11.5 57.5 8 64 8 C70.5 8 77 11.5 83 23 C94 45 105 76 115 88 C119 92.5 114.5 98 108 94.5 C96 88 89 67 80 55.5 C75 49 70 46 64 46 C58 46 53 49 48 55.5 C39 67 32 88 20 94.5 C13.5 98 9 92.5 13 88 Z" fill="url(#ag-y)"/>
        <path d="M47 75.5 C47.5 66.2 55 59 64.2 59 C71.8 59 78.2 63.8 80.2 70.6 C87.2 71.4 92.5 77.2 92.5 84.4 C92.5 91.2 87.6 96.8 81.2 98.0 C79.0 104.5 73.0 109 65.8 109 C60.5 109 55.8 106.5 52.8 102.6 C50.8 103.3 48.6 103.8 46.2 103.8 C38.4 103.8 32 97.4 32 89.5 C32 82.4 37.2 76.5 44.0 75.4 C45.0 75.3 46.0 75.3 47 75.5 Z" fill="url(#cx)"/>
        <path d="M49.5 80.5 L58.5 87.5 L49.5 94.5" stroke="#FFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="65" y1="94.5" x2="77.5" y2="94.5" stroke="#FFF" stroke-width="5.5" stroke-linecap="round"/>
      </svg>
      <span>Codex 控制台</span>
    </div>
    <button class="icon-btn" id="refreshBtn" type="button">刷新</button>
  </div>

  <!-- 1. Mode & Locked Config -->
  <div class="card">
    <div class="card-head">
      <span class="card-title">1 · 当前模式与档位</span>
      <span class="pill gray" id="modePill"><span class="dot"></span>检测中</span>
    </div>
    <div class="chips" id="configChips"></div>
    <div class="actions">
      <button class="action-btn" id="exitBtn" type="button">退出 /codex</button>
      <button class="action-btn" id="switchBtn" type="button">切换配置 (/codex)</button>
    </div>
  </div>

  <!-- 2. Bound Project & Thread -->
  <div class="card">
    <div class="card-head">
      <span class="card-title">2 · 绑定项目与会话</span>
      <span class="pill gray" id="opPill">-</span>
    </div>
    <div class="kv" id="projectKv">
      <span class="k">状态</span><span class="v">加载中...</span>
    </div>
  </div>

  <!-- 3. Live Run Status, Telemetry & Diff -->
  <div class="card">
    <div class="card-head">
      <span class="card-title">3 · 本轮进度与改动</span>
      <span class="pill gray" id="runPill">空闲</span>
    </div>
    <div id="telemetryText" class="empty">触发 /codex 后将实时展示耗时、Token 用量与改动文件。</div>
    <details id="diffDetails" style="display:none;">
      <summary>查看 git diff --stat 与摘要</summary>
      <pre id="diffPre"></pre>
    </details>
  </div>

  <!-- 4. CLI & Desktop Lock Health -->
  <div class="card">
    <div class="card-head">
      <span class="card-title">4 · 环境与桌面端写锁</span>
      <span class="pill gray" id="lockPill">检测中</span>
    </div>
    <div class="kv" id="envKv"></div>
  </div>

<script>
  let lastData = null;
  const EFFORT_MAP = { low: "低 · Low", medium: "中 · Medium", high: "高 · High", xhigh: "超高 · XHigh", max: "极高 · Max", ultra: "极限 · Ultra" };
  const TIER_MAP = { priority: "极速模式", default: "标准速度" };

  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
  }

  function render(data) {
    lastData = data;
    const st = data.state;
    const def = data.defaults || {};

    // Card 1: Mode & Config
    const modePill = document.getElementById("modePill");
    if (!st) {
      modePill.className = "pill gray";
      modePill.innerHTML = '<span class="dot"></span>纯 Antigravity';
    } else if (st.status === "running") {
      modePill.className = "pill amber";
      modePill.innerHTML = '<span class="dot"></span>Codex 运行中';
    } else if (st.status === "error") {
      modePill.className = "pill red";
      modePill.innerHTML = '<span class="dot"></span>上轮异常';
    } else {
      modePill.className = "pill green";
      modePill.innerHTML = '<span class="dot"></span>/codex 已就绪';
    }

    const model = (st && st.model) || def.model || "默认模型";
    const effort = EFFORT_MAP[(st && st.effort) || def.effort] || (st && st.effort) || def.effort || "默认深度";
    const tier = TIER_MAP[(st && st.tier) || def.tier] || (st && st.tier) || def.tier || "默认速度";
    document.getElementById("configChips").innerHTML = [
      '<span class="chip">' + esc(model) + '</span>',
      '<span class="chip">' + esc(effort) + '</span>',
      '<span class="chip">' + esc(tier) + '</span>'
    ].join("");

    // Card 2: Project & Session
    const opPill = document.getElementById("opPill");
    const projectKv = document.getElementById("projectKv");
    if (st && st.workspace) {
      opPill.className = "pill green";
      opPill.textContent = st.mode || "execute";
      const sid = st.session_id ? st.session_id.slice(0, 18) + (st.session_id.length > 18 ? "…" : "") : "新建对话";
      projectKv.innerHTML =
        '<span class="k">项目</span><span class="v">' + esc(st.project_name || st.workspace) + '</span>' +
        '<span class="k">路径</span><span class="v mono">' + esc(st.workspace) + '</span>' +
        '<span class="k">会话</span><span class="v mono">' + esc(sid) + '</span>';
    } else {
      opPill.className = "pill gray";
      opPill.textContent = "未绑定";
      projectKv.innerHTML = '<span class="k">状态</span><span class="v">在对话中输入 /codex 即可绑定项目</span>';
    }

    // Card 3: Run status, telemetry & diff
    const runPill = document.getElementById("runPill");
    const tel = document.getElementById("telemetryText");
    const diffDetails = document.getElementById("diffDetails");
    const diffPre = document.getElementById("diffPre");

    if (!st) {
      runPill.className = "pill gray";
      runPill.textContent = "空闲";
      tel.textContent = "触发 /codex 后将实时展示耗时、Token 用量与改动文件。";
      diffDetails.style.display = "none";
    } else if (st.status === "running") {
      const elapsed = Math.max(0, Math.floor(Date.now() / 1000) - (st.started_at || Math.floor(Date.now() / 1000)));
      runPill.className = "pill amber";
      runPill.textContent = "施工中 " + elapsed + "s";
      tel.textContent = "Codex 正在工作区编码与自测中…";
      diffDetails.style.display = "none";
    } else {
      const ok = st.exit_code === 0;
      runPill.className = ok ? "pill green" : "pill red";
      runPill.textContent = ok ? ("完成 · " + (st.duration_s ?? 0) + "s") : ("失败 (code " + st.exit_code + ")");
      const changedFiles = (st.git_status || "").split(/\r?\n/).filter(Boolean).length;
      const parts = [];
      parts.push("耗时 " + (st.duration_s ?? 0) + "s");
      if (changedFiles > 0) parts.push(changedFiles + " 个文件改动");
      if (st.usage) parts.push(st.usage);
      tel.textContent = parts.join(" · ");

      const detailBlocks = [];
      if (st.git_status) detailBlocks.push("=== git status ===\n" + st.git_status);
      if (st.git_diff_stat) detailBlocks.push("=== git diff --stat ===\n" + st.git_diff_stat);
      if (st.summary_preview) detailBlocks.push("=== Codex 摘要 ===\n" + st.summary_preview);
      if (detailBlocks.length > 0) {
        diffDetails.style.display = "block";
        diffPre.textContent = detailBlocks.join("\n\n");
      } else {
        diffDetails.style.display = "none";
      }
    }

    // Card 4: CLI & Lock Health
    const lockPill = document.getElementById("lockPill");
    const authOk = data.auth && data.auth.loggedIn;
    const lockActive = data.lock && data.lock.active;
    if (!authOk) {
      lockPill.className = "pill red";
      lockPill.innerHTML = '<span class="dot"></span>CLI 未登录';
    } else if (lockActive) {
      lockPill.className = "pill amber";
      lockPill.innerHTML = '<span class="dot"></span>桌面端活跃';
    } else {
      lockPill.className = "pill green";
      lockPill.innerHTML = '<span class="dot"></span>状态健康';
    }
    const lockDesc = lockActive
      ? ("检测到 " + data.lock.holders.join(" + ") + " 运行中（续聊旧对话时可能提示解锁或 fork）")
      : "无桌面端写锁占用，可随时原位续聊";
    document.getElementById("envKv").innerHTML =
      '<span class="k">CLI</span><span class="v">' + esc(data.auth ? data.auth.text : "-") + '</span>' +
      '<span class="k">写锁</span><span class="v">' + esc(lockDesc) + '</span>';
  }

  async function poll() {
    try {
      const fetcher = (window.sidecar && window.sidecar.fetch) ? window.sidecar.fetch : fetch;
      const r = await fetcher("/api/status", { method: "GET", cache: "no-store" });
      if (r.ok) render(await r.json());
    } catch {}
  }

  async function sendToChat(btn, message) {
    const orig = btn.textContent;
    btn.disabled = true;
    try {
      if (window.sidecar && window.sidecar.agent && window.sidecar.conversationId) {
        btn.textContent = "发送中…";
        await window.sidecar.agent.sendMessage(message);
        btn.textContent = "已发送 ✓";
      } else {
        await navigator.clipboard.writeText(message);
        btn.textContent = "已复制（请粘贴发送）";
      }
    } catch {
      try {
        await navigator.clipboard.writeText(message);
        btn.textContent = "已复制（请粘贴发送）";
      } catch {
        btn.textContent = "发送失败";
      }
    } finally {
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1600);
    }
  }

  document.getElementById("refreshBtn").addEventListener("click", poll);
  document.getElementById("exitBtn").addEventListener("click", (e) => sendToChat(e.currentTarget, "退出 /codex"));
  document.getElementById("switchBtn").addEventListener("click", (e) => sendToChat(e.currentTarget, "/codex"));

  poll();
  setInterval(() => {
    if (lastData && lastData.state && lastData.state.status === "running") {
      render(lastData);
    }
  }, 1000);
  setInterval(poll, 3000);
</script>
</body>
</html>`;

async function start() {
  if (process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN && process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) {
    try {
      const { SidecarApp } = await import("sidecar_sdk");
      const app = new SidecarApp();
      app.page("/", () => HTML);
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
    res.end(HTML);
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log("Codex Console standalone listening on http://127.0.0.1:" + PORT);
  });
}

start();
