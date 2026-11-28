# Changelog

All notable changes to `antigravity-codex` are documented in this file.

## [1.0.0] - 2026-11-28

### Added
- **Native Antigravity × OpenAI Codex `/codex` Plugin**: Dual-agent workflow with Bash (`run-codex.sh`) and Windows PowerShell (`run-codex.ps1`) runners, `--ignore-user-config` whitelist isolation, pinned `--json` session capture, and interactive `implementation_plan.md` + **Proceed** approval gate.
- **1-Turn Instant Picker & Session Lock**: Lightweight `/codex`-scoped `plugin/rules/AGENTS.md` preload, bilingual reasoning-depth labels, pre-synced top-6 recent sessions per project in `SKILL.md`, and automatic same-conversation session locking (`exit /codex` / `退出 /codex` to exit).
- **Bidirectional Codex Desktop Handoff**: Read-only SQLite lookup (`list-projects`, `list-sessions` reading Codex sidebar `threads.name` & `recency_at`, `show-session`), `init-shared`, and fail-closed `fork` with WAL `immutable=1` fallback.
- **Opt-In Targeted Lock Release**: `resume` detects `already has an active writer` (`HINT_THREAD_LOCKED`) and supports user-consented `--quit-app-on-lock` / `-QuitAppOnLock` with fail-closed single-owner attribution.
- **Fast Path & Inline Prompts**: `--prompt` / `-Prompt` inline execution for single-feature tweaks and quick operational tasks without unnecessary plan ceremony.
- **Safe Sandbox, Red-Team Review & Lifecycle Tools**: `doctor` health check, `--structured` / `--schema` (`resources/report.schema.json`), `--adversarial` red-team and `--base <branch>` read-only reviews, automatic duration/token telemetry & Git diff summary, and fail-closed `cleanup-worktree` (preserving unreferenced detached commits and unmerged branches).
- **Safe Installer Preview & Uninstall**: `install.sh` (`--dry-run`, `--uninstall`) and `install.ps1` (`-DryRun`, `-Uninstall`), backed by 132 Bash regression assertions and 3-platform GitHub Actions CI (Ubuntu / macOS / Windows).
- **Bilingual Docs, Landing Page & Live Demo**: Default Simplified Chinese `README.md`, `docs/README.en.md`, `docs/SECURITY.md`, GitHub Pages site (`docs/index.html`), and 1080p live demo video.
