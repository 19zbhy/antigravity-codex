#!/usr/bin/env node
/**
 * Zero-token Antigravity PreInvocation hook for antigravity-codex.
 * When a background Codex task finishes for the current conversation, injects a concise
 * 1-line telemetry banner via `metadata.user_markdown` (0 LLM tokens consumed).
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
  const lastInput = typeof payload.lastUserInput === "string" ? payload.lastUserInput.trim() : "";
  const banners = [];

  // Instant <20ms sidecar capsule when the user types bare `/codex` (before cold LLM turn starts)
  if (/^\/codex$/i.test(lastInput)) {
    banners.push("点击打开右侧配置台：[Codex 控制台](sidecar://codex-collaborator/codex-console/)");
  }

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

  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: "",
            metadata: { user_markdown: banners.join("\n\n") },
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
