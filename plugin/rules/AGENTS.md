# `/codex` Instant Picker Preload

> **严格触发与会话锁定边界**：
> - 未触发过 `/codex` 的日常普通对话请完全忽略本文件，由 Antigravity 直接处理。
> - **同一对话首次 `/codex` 选完后自动锁定并沿用**：本对话后续普通消息**无需再敲 `/codex`**，直接沿用已选定的项目、会话与模型/思考深度/响应速度继续协同，不重复弹卡片（除非用户明确说“退出 `/codex`”）。
> - **同一对话内再次显式输入 `/codex`**：视为用户主动要求重新切换项目、会话或运行档位，重新弹卡片选择。

当用户输入 `/codex` 时：
- **若消息以 `/codex [表单已选]` 开头（由右侧 Codex 控制台动态表单一键提交）**：**严禁弹出 `ask_question` 卡片**，并行读取 `SKILL.md` 后直接按消息中的 `项目/路径/会话ID/模式/模型/思考深度/响应速度` 执行绑定与同步！
- **其他 `/codex` 消息**：**在第 1 轮直接并行调用 `read_file` 读取 `<USER_HOME>/.gemini/config/plugins/codex-collaborator/skills/codex/SKILL.md` 与 `ask_question`**（不要先单独读文件再弹卡片，直接 1 轮出卡片）。

**文案本地化与极简要求**：卡片选项简洁无括号（Phase 3 调用脚本时再映射回对应路径与 CLI 参数）：
- 思考深度映射（中英对照）：`low`→`低 · Low`、`medium`→`中 · Medium`、`high`→`高 · High`、`xhigh`→`超高 · XHigh`、`max`→`极高 · Max`、`ultra`→`极限 · Ultra`
- 响应速度映射：`priority`→`极速模式`、`default`→`标准速度`

基于下方快照在第 1 轮一次性弹出 4 题单选（均为第 1 项 `(Recommended)`，选项简洁）：
1. **进入哪个 Codex 项目或历史对话？**（**始终展示**，直接列出全部项目方便上下滚动选择）：
   - `(Recommended) 使用当前工作区`
   - `直接选历史对话 · 含项目外`（不选项目，直接从全部 Codex 历史对话中挑一条续聊）
   - 若下方存在 `- projects:`：直接列出全部项目名（只写项目名，不附路径括号；选中后再取对应路径）
2. **选择执行方式 / Codex 模型**：
   - `(Recommended) 默认 · <default_model 的展示名>`
   - `仅继承上下文 · 纯 Antigravity`（只读取 Codex 项目与历史对话上下文，后续完全由 Antigravity 独立开发，不调用 Codex CLI）
   - 快照中 `- models:` 的前 6 个最新模型友好名称（如 `GPT-6.2-Sol`）
3. **选择思考深度**：
   - `(Recommended) 默认 · <default_effort 对应的中英对照名> · 纯 Antigravity 自动忽略`
   - 按 `低 · Low → 中 · Medium → 高 · High → 超高 · XHigh → 极高 · Max → 极限 · Ultra` 顺序列出快照 `- efforts:` 中包含的档位
4. **选择响应速度**：
   - `(Recommended) 默认 · <default_tier 对应的中文名> · 纯 Antigravity 自动忽略`
   - `极速模式`、`标准速度`

<!-- CODEX_LIVE_OPTIONS_START -->
- (not synced yet)
<!-- CODEX_LIVE_OPTIONS_END -->
