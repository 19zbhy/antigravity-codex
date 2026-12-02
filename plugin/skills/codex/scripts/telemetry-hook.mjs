#!/usr/bin/env node
/**
 * Zero-token Antigravity PreInvocation hook for antigravity-codex.
 * 1. Bare `/codex` -> 0-LLM <50ms instant reply with clickable Codex Console pill (`terminationBehavior: "terminate"`).
 * 2. Finished background Codex task -> injects a concise 1-line telemetry banner.
 * Completely silent ({}) for all normal non-/codex conversations.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CODEX_DIR = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
const STATUS_FILE = path.join(CODEX_DIR, "antigravity-codex-status.json");
const MARKER_FILE = path.join(CODEX_DIR, ".agy-hook-announced.json");
const MAX_AGE_SECONDS = 300;

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function writeJsonAtomic(filePath, data) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch {}
}

function extractCommandText(rawInput) {
  let s = String(rawInput || "");
  const m = /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i.exec(s);
  if (m) {
    s = m[1];
  } else {
    const idx = s.search(/<ADDITIONAL_METADATA>/i);
    if (idx !== -1) s = s.slice(0, idx);
  }
  s = s.trim().replace(/\s+/g, " ");
  s = s.replace(/^@\[\/?((?:codex-collaborator[:/])?codex)\]$/i, "/codex");
  return s;
}

function formatBanner(run) {
  const isOk = run.status === "done";
  const parts = [];
  if (run.model) {
    parts.push(run.effort ? `\`${run.model}\` (${run.effort})` : `\`${run.model}\``);
  }
  if (typeof run.duration_s === "number" && Number.isFinite(run.duration_s)) {
    parts.push(`耗时 ${run.duration_s}s`);
  }
  const changed = String(run.git_status || "")
    .split(/\r?\n/)
    .filter(Boolean).length;
  if (changed > 0) {
    parts.push(`${changed} 个文件改动`);
  }
  if (run.usage) {
    parts.push(String(run.usage).trim());
  }
  if (isOk) {
    return `> ⚡ **Codex 执行完成**${parts.length ? " · " + parts.join(" · ") : ""}`;
  }
  const rc = run.exit_code != null ? `（退出码 \`${run.exit_code}\`）` : "";
  const preview = String(run.summary_preview || "").trim().split(/\r?\n/)[0].slice(0, 120);
  const tail = preview ? ` · ${preview}` : "";
  return `> ⚠️ **Codex 执行中断**${rc}${parts.length ? " · " + parts.join(" · ") : ""}${tail}`;
}

function main() {
  let raw = "";
  try {
    raw = fs.readFileSync(0, "utf8");
  } catch {
    process.stdout.write("{}");
    return;
  }
  let payload = null;
  try {
    payload = JSON.parse(raw || "{}");
  } catch {
    process.stdout.write("{}");
    return;
  }
  if (!payload || typeof payload !== "object") {
    process.stdout.write("{}");
    return;
  }
  if (payload.hookEventName && payload.hookEventName !== "PreInvocation") {
    process.stdout.write("{}");
    return;
  }

  const convId = typeof payload.conversationId === "string" ? payload.conversationId.trim() : "";
  const cmdText = extractCommandText(payload.lastUserInput || "");

  // 0-LLM <50ms instant reply for bare `/codex` (skips cold LLM turn completely)
  if (/^\/codex$/i.test(cmdText)) {
    process.stdout.write(
      JSON.stringify({
        injectSteps: [
          {
            systemMessage: {
              systemMessage:
                "请在右侧 [Codex 控制台](sidecar://codex-collaborator/codex-console/) 中选择项目（或「项目外历史对话」）、全部历史会话与执行方式（支持「仅继承上下文 · 纯 Antigravity」），选完点击「应用配置」即可开始。",
            },
          },
        ],
        terminationBehavior: "terminate",
      })
    );
    return;
  }

  const banners = [];
  if (convId) {
    const convKey = convId.startsWith("conv-") ? convId : `conv-${convId}`;
    const store = readJsonSafe(STATUS_FILE);
    const runs = store && store.runs && typeof store.runs === "object" ? store.runs : null;
    if (runs) {
      const now = Math.floor(Date.now() / 1000);
      const finished = Object.values(runs)
        .filter((r) => {
          if (!r || typeof r !== "object") return false;
          if (r.conv_id !== convKey) return false;
          if (r.status !== "done" && r.status !== "error") return false;
          const fin = Number(r.finished_at || r.updated_at || 0);
          return fin > 0 && now - fin <= MAX_AGE_SECONDS;
        })
        .sort((a, b) => (b.finished_at || b.updated_at || 0) - (a.finished_at || a.updated_at || 0));

      if (finished.length > 0) {
        const latest = finished[0];
        const runId = String(latest.run_id || "").trim();
        if (runId) {
          const markers = readJsonSafe(MARKER_FILE) || {};
          if (markers[convKey] !== runId) {
            markers[convKey] = runId;
            const keys = Object.keys(markers);
            if (keys.length > 64) {
              for (const k of keys.slice(0, keys.length - 64)) delete markers[k];
            }
            writeJsonAtomic(MARKER_FILE, markers);
            banners.push(formatBanner(latest));
          }
        }
      }
    }
  }

  if (banners.length === 0) {
    process.stdout.write("{}");
    return;
  }

  // Omit `metadata.user_markdown` to avoid Antigravity's protobuf reflection bug that drops hook responses
  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: banners.join("\n\n"),
          },
        },
      ],
    })
  );
}

try {
  main();
} catch {
  process.stdout.write("{}");
}
