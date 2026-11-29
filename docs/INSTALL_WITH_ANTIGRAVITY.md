# Install `antigravity-codex` via Antigravity

> **For Antigravity Agents**: Never hand-craft or copy old inline scripts. Always install directly from the repository's official installer (`plugin/install.sh` on macOS/Linux, `plugin/install.ps1` on Windows).

## Steps

1. **Clone (or pull) the official repository** (optionally check out a release tag such as `v1.2.0`):
   ```bash
   git clone https://github.com/agy-codex/antigravity-codex.git
   cd antigravity-codex
   ```
2. **Run the official platform installer**:
   - **macOS / Linux**:
     ```bash
     ./plugin/install.sh
     ```
   - **Windows (PowerShell 7+ / `pwsh`)**:
     ```powershell
     .\plugin\install.ps1
     ```
3. **Run `doctor` to verify installation and Codex CLI login**:
   - **macOS / Linux**:
     ```bash
     ~/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh doctor
     ```
   - **Windows**:
     ```powershell
     pwsh -NoProfile -File "$HOME\.gemini\config\plugins\codex-collaborator\skills\codex\scripts\run-codex.ps1" doctor
     ```

Once `Doctor passed` is printed, the user can type `/codex` in any conversation to start.
