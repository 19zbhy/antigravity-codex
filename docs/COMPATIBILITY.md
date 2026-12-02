# Compatibility, Upgrade & Rollback Guide

## 1. Platform Verification Matrix

We distinguish clearly between **real-device end-to-end verification** and **automated CI verification**:

| Platform | Verification Status | Tested Environment | Verified Flows | Known Notes |
| --- | --- | --- | --- | --- |
| **macOS (Apple Silicon)** | **Real-Device E2E Verified** (2026-11-29) | macOS (Apple Silicon), Google Antigravity 2.0, OpenAI Codex CLI `0.171.0-alpha.13` (ChatGPT Desktop bundled), Node.js `v26.4.0` | Fresh install & `doctor`, 1-turn `/codex` picker & session lock, Fast Path & `Proceed` gate, Codex Desktop thread lookup (`show-session`) & in-place `resume`, optional `Codex 控制台` Sidecar aux-pane with 1-click `退出 /codex` & `切换配置`, `--uninstall` | When Codex Desktop holds an active writer lock on an open thread, `run-codex` asks before closing the uniquely attributed app or falling back to `fork`. |
| **Linux (Ubuntu)** | **Automated CI Verified** | GitHub Actions `ubuntu-latest` (Bash regression suite) | Runner flags, TOML scoping, worktree safety, `fork` handoff, SQLite schema degradation, installer `--dry-run` / `--uninstall` | Real desktop E2E feedback welcome via GitHub Issues. |
| **Windows (PowerShell 7+)** | **Automated CI Verified** | GitHub Actions `windows-latest` (`pwsh` regression suite) | `run-codex.ps1` flags, `doctor`, worktree safety, `install.ps1 -DryRun` / `-Uninstall` | Requires PowerShell 7+ (`pwsh`). Optional Codex Desktop project/session lookup uses Python 3. Real desktop E2E feedback welcome. |

---

## 2. Capability & Dependency Matrix

| Capability | macOS / Linux | Windows (PowerShell 7+) | Behavior When Optional Helper Is Missing |
| --- | --- | --- | --- |
| **Core Execution (`execute`, `review`, `resume`, `fork`)** | `bash`, `codex`, `git` | `pwsh`, `codex`, `git` | Always works with zero extra runtime dependencies |
| **Codex Desktop Project & Thread Lookup (`list-projects`, `list-sessions`, `show-session`)** | Built-in `python3` (or `sqlite3` fallback) | Python 3 (`python` / `python3`) | Gracefully degrades to current workspace mode; `doctor` reports missing helper or schema mismatch |
| **Optional `Codex 控制台` Sidecar Panel** | Antigravity built-in Node (`sidecar_sdk`) | Antigravity built-in Node (`sidecar_sdk`) | Opt-in only; disabled by default so non-UI users have zero background processes |

---

## 3. Upgrade & Rollback

### Upgrade (`main` vs. Tagged Release)
Re-running the installer overwrites only plugin files under `~/.gemini/config/plugins/codex-collaborator/` and refreshes the synced model/project snapshot. **Your `~/.codex/config.toml`, Codex Desktop history, and workspace files are never modified.**

- **Track latest `main` branch** (includes latest fixes since the last tag): run `git pull --ff-only` then re-run `./plugin/install.sh` (or `.\plugin\install.ps1`).
- **Pin a tagged Release** (e.g. `v1.4.0`): run `git fetch --tags && git checkout v1.4.0` before running the installer.

**macOS / Linux:**
```bash
cd antigravity-codex
git fetch --tags && git pull --ff-only
./plugin/install.sh
~/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh doctor
```

**Windows (PowerShell 7+):**
```powershell
cd antigravity-codex
git fetch --tags && git pull --ff-only
.\plugin\install.ps1
pwsh -NoProfile -File "$HOME\.gemini\config\plugins\codex-collaborator\skills\codex\scripts\run-codex.ps1" doctor
```

### Rollback to a Previous Version Tag
```bash
cd antigravity-codex
git checkout <tag>
# For v1.2.0 and newer:
./plugin/install.sh   # or .\plugin\install.ps1 on Windows
# For v1.1.0 and earlier (before installer moved into plugin/):
./install.sh          # or .\install.ps1 on Windows
```
