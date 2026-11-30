---
name: codex
description: >-
  仅当用户输入 /codex 斜杠命令，或在对话中明确要求“交给 Codex / 开启协同”时激活（平时普通编码请求请勿自动激活，由 Antigravity 直接完成）。激活后由 Antigravity 负责发散思维探路、用人话对齐目标与边界并做独立终审；由 Codex CLI 负责自主工程实现与现场自测闭环。
---

# Antigravity × Codex 协同技能 (`/codex`)

> **触发、控制台同步与退出边界**：仅在用户通过 `/codex` 显式召唤、或明确口头指定交给 Codex 时启用。一旦本对话通过 `/codex` 选定项目、会话与运行档位，**自动在本对话内锁定并沿用该配置**——后续普通消息无需再敲 `/codex`，直接沿用同一项目、会话与模型档位继续走协同闭环；**仅当用户在同一对话里再次显式输入 `/codex`** 时，才重新弹出选择卡片切换项目或档位。**只要选完项目与会话，必须在当轮立刻调用 `run-codex.sh set-status --status ready --run-id "conv-<Conversation ID>" ...`（其中 `<Conversation ID>` 必须原样填入系统 `<user_information>` 提供的精确 `Conversation ID` UUID，严禁省略、保留占位符或自造名称，否则无工作区的对话无法让右侧控制台自动展开！）并在当轮确认回复中附上 `[Codex 控制台](sidecar://codex-collaborator/codex-console/)` 胶囊（绝不拖到后续执行轮次）**；**只要用户说「退出 `/codex`」，必须先调用 `run-codex.sh set-status --status exited --workspace "<当前项目路径>" --run-id "conv-<当前对话ID>"` 仅清空当前对话绑定（不波及同仓库其他会话），且仅在命令返回退出码 `0` 时向用户确认已退出（若返回非零，如任务仍在运行或绑定已失效，须如实告知失败原因）**。协同期间请严格遵循 **「Antigravity 管 Why & What（产品发散、人话沟通、架构边界、终审把关），Codex 管 How（地道工程设计、极速编码、现场自测闭环）」** 的分工原则，切勿在未获用户允许时由 Antigravity 自己改业务源码。

---

## Phase 0：1 轮秒弹项目与 Codex 运行档位选择

1. **1 轮秒弹选择卡片（若已在第 1 轮通过 `rules/AGENTS.md` 预热弹出，直接承接用户选择，勿重复弹卡片）**：
   - 直接读取下方由安装脚本与 `run-codex.sh` 自动同步好的本机实时快照（**不要在弹卡片前额外跑终端或读 `config.toml`**；仅当下方快照为 `- (not synced yet)` 时，才先跑一次 `run-codex.sh sync-options`）。
   - **选项文案简洁无括号**：思考深度采用中英对照，响应速度使用自然中文，Phase 3 传参时再映射回路径与 CLI 参数（`--model <slug>`、`--effort <low|medium|high|xhigh|max|ultra>`、`--tier <priority|default>`）：
     - 思考深度映射（中英对照）：`low`→`低 · Low`、`medium`→`中 · Medium`、`high`→`高 · High`、`xhigh`→`超高 · XHigh`、`max`→`极高 · Max`、`ultra`→`极限 · Ultra`
     - 响应速度映射：`priority`→`极速模式`、`default`→`标准速度`
   - 若用户尚未选择且未在 `/codex` 消息中显式指定全部参数，第 1 轮立即调用 `ask_question` **只弹出以下 2 题单选**（**不要在第 1 轮询问思考深度和响应速度**）：
     - **问题 1（进入哪个 Codex 项目或历史对话）**（**始终展示**，直接列出全部项目方便上下滚动选择）：
       - `(Recommended) 使用当前工作区`
       - `直接选历史对话 · 含项目外`（不选项目，直接从全部 Codex 历史对话中挑一条续聊，包含不属于任何已注册项目的独立对话）
       - 若下方存在 `- projects:`：直接列出全部项目名（只写项目名，不附路径括号；选中后再取对应路径）。
     - **问题 2（选择执行方式 / Codex 模型）**：
       - `(Recommended) 默认 · <default_model 的展示名>`
       - `仅继承上下文 · 纯 Antigravity`（只继承 Codex 项目与历史对话上下文，后续完全由 Antigravity 独立开发，不调用 Codex CLI，零 Codex 额度消耗）
       - 快照中 `- models:` 的前 6 个最新模型友好名称（如 `GPT-6.2-Sol`）。
2. **第 2 轮条件分支：按是否选了「纯 Antigravity」决定弹窗内容（严禁让纯 Antigravity 用户选 Codex 推理强度！）**：
   - **关键条件规则**：
     - **若第 1 轮选了 `仅继承上下文 · 纯 Antigravity`**：**绝对禁止**弹出「选择思考深度」和「选择响应速度」两题！若第 1 轮选的是项目或「直接选历史对话 · 含项目外」，本轮**只弹 1 题**（可滚动历史对话列表）；若选的是「使用当前工作区」，本轮**无需再弹任何卡片**，直接执行步骤 3 完成绑定！
     - **若第 1 轮选了任意 Codex 模型**：在本轮的**同一次 `ask_question` 调用中合并弹出**（不增加交互轮次）：
       - 对话选择卡片（仅当第 1 轮选了具体项目或「直接选历史对话 · 含项目外」时包含；若选了「使用当前工作区」且未提及老对话，则只弹下面 2 题）；
       - **选择思考深度**：`(Recommended) 默认 · <default_effort 对应的中英对照名>`，按 `低 · Low → 中 · Medium → 高 · High → 超高 · XHigh → 极高 · Max → 极限 · Ultra` 顺序列出快照 `- efforts:` 中包含的档位；
       - **选择响应速度**：`(Recommended) 默认 · <default_tier 对应的中文名>`、`极速模式`、`标准速度`。
   - **严禁做 7 条一页的繁琐翻页！** Antigravity 选单卡片本身支持鼠标上下滚动，直接把全部缓存对话一次性列出来让用户滑动选择：
   - **若选了「直接选历史对话 · 含项目外」**：
     - 优先直接读取下方快照 `- project_sessions:` 下的 `- __all__:` 预同步列表（每条格式为 `<sid> | <时间> | <cwd> | <对话名>`，零额外命令轮次），一次性弹出可滚动单选卡片（标题：`选择 Codex 历史对话`）：
       - 逐条列出缓存的全部 `<对话名> · <时间>`（最多 30 条，直接全部展示，不要截断成 6 条）
       - 若 `- __all__:` 下存在 `- __more__: N`：在末尾放 `加载全部历史对话（还有 N 条）`
       - `刷新对话列表`（点此项或无缓存时调用 `run-codex.sh list-sessions --all --limit 500` 实时查库）
     - **一次展开全部**：当用户选中 `加载全部历史对话（还有 N 条）` 时，运行 `run-codex.sh list-sessions --all --limit 500`（Windows 为 `-All -Limit 500`，`toolSummary` 填 `加载全部历史对话`），直接把最多 500 条历史对话一次性放入同一张可滚动卡片让用户鼠标滑动点选；若输出尾行仍有 `more: M, next_offset: K`，则在末尾附 `继续加载剩余 M 条`（按 `--offset K` 继续拉取，确保任意数量历史对话都可达）。
     - 选中某条历史对话后，将该对话对应的 `<cwd>` 作为 `<workspace_dir>`（若 `<cwd>` 为空或目录不存在则回退当前工作区），目录名作为 `<项目名>`，然后按下方「选中某条老会话」一步同步控制台。
   - **若选了某个 Codex 项目**：
     - 将该项目路径作为本次任务的 `<workspace_dir>`。
   - **优先直接使用下方快照里的 `- project_sessions:` 预同步列表（零额外命令轮次，省去一次 `list-sessions` 往返！）**：
     - 若下方 `- project_sessions:` 中已有该项目的历史对话，**不要先跑 `list-sessions`**，直接在本轮并行读取 `<project_path>/.agents/state.md`（若存在）并调用 `ask_question` 一次性弹出可滚动单选卡片（标题：`选择「<项目名>」中的对话`；选项简洁无重复前缀、无冗余括号）：
       - `(Recommended) 新建对话`
       - 逐条列出缓存的全部 `<对话名> · <时间>`（最多 30 条，全部一次性展示，例如 `重构登录模块 · 11-27 21:38`，**不要**截断成 6 条，也不要每条重复写“继续老会话：”）
       - 若快照中该项目下存在 `- __more__: N`（表示还有更早的历史对话）：在末尾放 `加载全部历史对话（还有 N 条）`
       - `刷新对话列表`（仅当用户点此项，或快照中无该项目缓存时，才运行 `run-codex.sh list-sessions "<project_path>" --limit 500` 实时查库并一次性弹窗）
     - **一次展开全部**：当用户选中 `加载全部历史对话（还有 N 条）` 时，运行 `run-codex.sh list-sessions "<project_path>" --limit 500`（Windows 为 `-Limit 500`，`toolSummary` 填 `加载全部历史对话`），直接把该项目的历史对话一次性放进同一张可滚动卡片让用户滑动点选；若输出尾行仍有 `more: M, next_offset: K`，则在末尾附 `继续加载剩余 M 条`（按 `--offset K` 继续拉取）。
     - **不默认自动 `init-shared`**：仅当项目已存在 `.agents/state.md` 时顺手读取；不要在普通任务里擅自运行 `init-shared` 创建 `.agents/` 目录（仅在用户明确要求「开启双端共享」时再执行）。
     - **选「使用当前工作区」且用户未提及接力老对话时**：直接进入 Phase 1，**不要**额外调用 `list-sessions` 浪费轮次。
   - 当用户选中某条老会话时：
       1. **极速一步读取历史并同步控制台（减少耗时与弹窗次数）**：直接运行 `run-codex.sh show-session <session_id> --turns 8 --sync-run-id "conv-<Conversation ID>"`（仅当选了 `仅继承上下文 · 纯 Antigravity` 时用 `--turns 15` 以便 Antigravity 完整接手；标准 Codex 协同模式下 Codex 原位续聊本身自带完整历史，只需 `--turns 8` 极速同步摘要；按需附 `--model` / `--effort` / `--tier`，纯 Antigravity 模式传 `--model "antigravity-only"`；`toolSummary` 使用简短中文如 `读取历史并同步控制台`）。该命令会一次完成读取纯净历史正文与同步右侧面板，**无需再额外调用 `set-status`**！读完后**禁止额外读工作区大文件拖慢响应**，立刻用 3–5 行简明确认并附上明显提示 `👉 点击打开右侧控制台：[Codex 控制台](sidecar://codex-collaborator/codex-console/)`（Antigravity 平台限制插件无法强制弹窗，点击一次即可常驻右侧）。**若 `show-session` 输出“文件不存在”或“0 条消息”，必须如实告知用户「未导入历史正文（仅接手了项目目录）」并请用户决定重选会话或直接基于项目目录继续，严禁谎称“已继承上下文”**；
       2. **标准 Codex 协同模式**：**Phase 3 默认使用 `resume --session <id>` 原位续聊**（切回 Codex App 可直接在该对话中看到新增回合；仅当用户明确要求“分叉 / 不要改原对话”时才使用 `fork --session <id>`）。
          - **若 `resume` 报 `already has an active writer`（`HINT_THREAD_LOCKED`）**：严禁未经告知直接关闭 Codex 桌面端！立刻调用 `ask_question` 告知用户并给出 2 个选项：
            1. `(Recommended) 关闭 Codex 桌面端并原位续聊` → 用户同意后，带上 `--quit-app-on-lock`（Windows 为 `-QuitAppOnLock`）重新运行 `resume`，自动优雅关闭 Codex 桌面端释放写锁后原位继续；
            2. `不关闭，分叉出新对话继续` → 用户不同意关闭时，改用 `fork --session <id>` 无损继承上下文继续执行（不关闭 Codex 桌面端）。
3. **Phase 0 结束动作：单次同步状态 + 界面清爽规范（严禁重复写入）**：
   - **界面清爽规范**：所有 `run_command` 调用的 `toolSummary` **必须使用简短中文**（如 `读取历史并同步控制台`、`同步 Codex 控制台`、`交由 Codex 执行`、`只读代码审查`），避免界面出现杂乱英文日志；若上一步已通过 `show-session --sync-run-id ...` 完成同步，**严禁再跑一次 `set-status`**。
   - 仅当未通过 `show-session --sync-run-id` 同步时（如新建对话或使用当前工作区），调用**唯一一次** `run-codex.sh set-status --status ready --run-id "conv-<Conversation ID>" ...` 将状态同步到右侧面板（**`<Conversation ID>` 必须原样填入系统 `<user_information>` 中的精确 `Conversation ID` UUID，例如 `conv-6f49dadd-aeeb-4823-8d96-495f547d9808`，严禁省略或自编名字**，以确保无本地工作区的对话也能自动展开右侧控制台），并在本轮确认回复中附上一枚原生侧边栏快捷胶囊 `[Codex 控制台](sidecar://codex-collaborator/codex-console/)`（日常连续普通消息中勿重复刷屏）：
     - **若选了 `仅继承上下文 · 纯 Antigravity`（或口头要求由 Antigravity 直接干活）**（无论选择了「使用当前工作区」「新建对话」还是「已有老会话」）：传 `--model "antigravity-only"`（不传 effort/tier）完成这**唯一一次** `set-status` 后**立即结束 Phase 0**（严禁再执行第二次通用 `set-status` 覆盖 `antigravity-only`）；同时解除“不改业务源码”限制，**后续所有需求均由 Antigravity 独立完成，严禁调用 `run-codex.sh execute / review / resume / fork`**（运行器本身也会以 `exit 5` 硬拦截，保障零 Codex 额度消耗），直至用户再次显式输入 `/codex` 切换回 Codex 模型。
     - **若选了 Codex 模型（标准协同模式）**：传 `--workspace "<ws>" --project "<项目名>" --session "<session_id或空>" --session-title "<对话名或空>" --model "<model或空>" --effort "<effort或空>" --tier "<tier或空>"`（选“沿用默认”的项传空或省略，Phase 3 沿用 `~/.codex/config.toml`）。
   - **退出命令**：当用户说「退出 `/codex`」时，调用 `run-codex.sh set-status --status exited --workspace "<ws>" --run-id "conv-<当前对话ID>"` 仅清空当前对话绑定（不影响同仓库其他会话或其他并行任务；仅在退出码为 `0` 时确认退出成功，否则如实提示失败原因）。每次 `run-codex.sh` 执行后会自动静默刷新下方快照。

<!-- CODEX_LIVE_OPTIONS_START -->
- (not synced yet)
<!-- CODEX_LIVE_OPTIONS_END -->

---

## Phase 1：任务分级、快速探路与“人话”任务书（Antigravity）

0. **任务分级：轻量直达快车道（Fast Path）vs 正式方案门禁（Full Plan Path）**：
   - **快车道（1 轮直达，免写任务书、免等 `Proceed`）**：若用户需求是**目标明确、影响面清晰、无不可逆破坏风险**的轻量操作或单功能小改动——例如：加一个独立开关/按钮/小交互、调样式或改文案、修一个明确的小 Bug、启停/重启服务、运行构建/测试、查日志、或只读代码审查（`review`）——**禁止做多轮冗长摸排，也不要先 `write_file` 写临时文件**！直接用 `--prompt "<简洁、不加戏的任务指令>"`（Windows 为 `-Prompt`）并携带 `--conv-id "conv-<当前对话ID>"`（Windows 为 `-ConvId`）在**本轮直接调用 `run-codex.sh`** 交给 Codex 执行（例如：`run-codex.sh execute "/path/to/ws" --conv-id "conv-<当前对话ID>" --prompt "为番茄钟添加深色模式切换按钮与样式，并补充对应单元测试"`）。
   - **正式门禁（走下方 Phase 1 → Phase 2）**：仅当涉及**跨模块功能开发、架构重构、多方案权衡、或删除/覆盖/高风险配置改动**（或用户明确要求先看方案）时，先在 **1 轮内并行完成必要只读摸排**，再出极简 `implementation_plan.md` 等待用户点击 **Proceed**。

1. **严禁越权改代码 + 优先感知跨端共享上下文**：
   - 只用只读工具（`read_file`、搜索工具、只读命令）快速摸清相关代码结构、现有约定与可复用模块。
   - **共享项目状态感知**：若工作区存在 `AGENTS.md` 或 `.agents/state.md`，优先读取以了解独立 Codex 或历史会话刚刚做过的改动、遗留问题与约定；若当前环境已配置 `basic-memory` 等共享记忆 MCP，按需检索该项目的长期架构决策并浓缩进任务书。
   - **老会话接力（按需）**：若用户明确希望从 Codex Desktop / CLI 的某条历史会话继续干活，可先调用 `run-codex.sh list-sessions /absolute/path/to/workspace` 只读列出该项目最近的 Codex 线程，并在 Phase 3 默认使用 `resume --session <id>` 原位续聊（若用户希望不改动原对话则改用 `fork --session <id>`）。
2. **发散思维前置与视觉分工（灵活判断）**：
   - **若需求开放、存在多种实现路径（如“快改轻量版 vs 高扩展重构版”）或发现潜在产品盲区**：先用通俗好懂的“人话”给出 2～3 个思路与利弊对比（必要时配合 `ask_question` 让用户一键选方向），帮用户打开思路、敲定大方向后再写方案卡片。
   - **若涉及前端视觉设计、配色布局或高清截图审阅**：优先由 Antigravity 直接与用户对齐视觉风格并完成审图，不要把大体积原图塞进 Codex 上下文；纯逻辑/工程模块再交由 Codex 实现。
   - **若需求目标已经非常明确**：直接生成方案卡片，同时主动补充你帮用户额外想到的边界防坑点。
3. **生成“抓大放小、人话可读”的任务书 `<Artifact Directory Path>/implementation_plan.md`**（可按任务类型参考同目录 `resources/implementation-task.md`、`bugfix-task.md` 或 `review-task.md`；将 `ArtifactMetadata` 设为 `UserFacing: true` 和 `RequestFeedback: true` 以渲染 **Proceed** 按钮）：
   - **只读审查特例**：若用户明确要求「只读审查 / Code Review / 源码审计」（不改任何代码），可在 Phase 0 选完档位后直接用 `review` 子命令（`read-only` 沙箱）移交 Codex 审计，无需等待 `Proceed` 写代码门禁。
   - 方案顶部必须保留执行标记与选定的 Codex 运行参数（确保下一轮收到用户确认信号时准确透传）：
     `> 执行方式：用户确认后通过 codex 技能调用 run-codex.sh 交由 OpenAI Codex CLI 自主工程实现与现场自测闭环`
     `> Codex 运行配置：model=<选择值或默认> | effort=<选择值或默认> | tier=<选择值或默认>`
   - **严禁堆砌伪代码或擅自“加戏”过度设计**！方案保持短小精悍（常规任务控制在 **15～25 行内**，让用户 5 秒扫完就能拍板，且只写用户真实需要的核心点，不额外塞入未要求的附属特性），聚焦以下 4 个模块：
     1. **目标与体验逻辑（Goal & Behavior）**：用清晰的大白话描述要解决的问题、期望的交互/业务表现与输入输出规则。
     2. **发散防坑与边缘情况（Edge Cases & Guardrails）**：列明异常输入、空状态、并发/状态同步、向后兼容等需要兜底的边界场景。
     3. **架构切入点与作用域红线（Workspace Root & Scope Boundaries）**：指明工作区绝对路径、相关联的现有目录/模块、项目既有的技术栈约定，以及**严禁触碰的文件/目录红线**（具体函数怎么拆、代码怎么组织最优雅，完全交由 Codex 自主设计）。
     4. **现场自测与交付标准（Self-Test & Acceptance Criteria）**：明确要求 Codex 在修改完成后，必须在工作区内自行跑通哪些构建、类型检查、Lint 或测试命令才能交卷。

---

## Phase 2：强制人工确认门禁（正式方案任务适用）

> 轻量直达任务（Fast Path）与只读审查（`review`）跳过本阶段，直接进入 Phase 3。

1. 用简明“人话”总结方案的核心思路与取舍点，引导用户查看 `implementation_plan.md`，然后**立即停止工具调用，等待用户拍板**。
2. 若用户提出调整意见，先更新 `implementation_plan.md` 并再次请用户确认；在用户明确点头（点击 **Proceed** 或回复确认）前，**严禁调用 `run-codex.sh`**。

---

## Phase 3：放权移交 Codex 极速施工 + 现场自测闭环

用户确认后，使用字面量绝对路径直接调用辅助脚本（不要使用 `$VAR` 或 `$(...)` 展开，也不要用 `&&`、`;`、`|` 拼接其他命令，以确保 Antigravity 的 `Always Allow` 前缀自动放行永久生效）：

`<USER_HOME>/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh`

调用 `run_command` 执行命令（设置 `WaitMsBeforeAsync: 10000`、`NotificationTimeoutSeconds: 240`；**每次 `execute` / `review` / `resume` / `fork` 均须携带 `--conv-id "conv-<当前对话ID>"`（Windows 为 `-ConvId`）以精确归属当前宿主对话**；按 Phase 0 选择按需附加 `--model` / `--effort` / `--tier`，沿用默认的项直接省略；若用户要求隔离分支可加 `--worktree`）。启动后向用户简短告知已交由 Codex 执行时，顺手附上一枚原生侧边栏快捷胶囊 `[Codex 控制台](sidecar://codex-collaborator/codex-console/)`（仅附一次，不要重复刷屏），方便用户一键点开右侧实时进度面板：

```bash
# 写代码 / 重构 / 修 Bug（workspace-write 沙箱）
<USER_HOME>/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh execute /absolute/path/to/workspace /absolute/path/to/implementation_plan.md /absolute/path/to/artifact_dir/scratch/codex_last_message.md --conv-id "conv-<当前对话ID>" --model <model> --effort <effort> --tier <tier>

# 只读代码审查 / 架构审计（strict read-only 沙箱，严禁改文件；支持 --base <branch> 与 --adversarial 红队对抗式审查）
<USER_HOME>/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh review /absolute/path/to/workspace /absolute/path/to/artifact_dir/scratch/review_spec.md /absolute/path/to/artifact_dir/scratch/codex_last_message.md --conv-id "conv-<当前对话ID>" --model <model> --effort <effort> --tier <tier>

# 红队对抗式分支 Diff 审查（无需手写 spec 文件，自动比对 --base main...HEAD）
<USER_HOME>/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh review /absolute/path/to/workspace --conv-id "conv-<当前对话ID>" --base main --adversarial
```

- **白名单轻量隔离（默认开启）**：脚本自动使用 `--ignore-user-config` 跳过桌面端 `~/.codex/config.toml` 里的重型插件与 MCP（仅白名单透传顶层 `model`、`model_reasoning_effort`、`service_tier` 与 `[features].respect_system_proxy`），以降低 Codex 启动与上下文开销（如需加载完整桌面配置可加 `--no-isolate`）。
- **严格隔离失败即中止与安全清理**：若传入 `--worktree` 但当前目录非 Git 仓库或 CLI 不支持，脚本会直接报错退出，绝不降级写主工作区；合并或验收完毕后可用 `run-codex.sh cleanup-worktree <worktree_path> [--delete-branch]` 安全清理临时 worktree（默认拒绝丢弃未提交改动或未合并分支）。
- **结构化交付与自动遥测摘要**：支持按需附加 `--structured`（使用内置 `resources/report.schema.json`）或 `--schema <file>` 约束 Codex 输出结构化验收 JSON；每次执行完毕后，脚本会自动从 `*.events.jsonl` 汇总耗时与 Token 用量，并附带 `git status --short` 与 `git diff --stat` 摘要。
- **环境一键体检**：若遇到 CLI 异常、未登录或配置不生效，可直接运行 `run-codex.sh doctor` 快速定位环境状态。
- **精确会话绑定**：`execute` 成功后会自动从日志提取本次 `session_id` 写入同目录的 `*.session_id`；后续 `resume` 只要传入同一个 `codex_last_message.md` 路径，即可精确续接该任务会话（亦支持 `--session <id>`），避免多任务并发时 `--last` 串会话。
- **静默摘要模式（默认开启）**：完整过程日志会落盘到同目录的 `*.log` 文件，终端仅回传最终摘要（`codex_last_message.md`），减少 Antigravity 侧的无效上下文消耗（如需实时查看完整过程日志，可在调试时设置 `CODEX_VERBOSE=1`）。
- 要求 Codex 遵守**精简输出纪律**：不要向 stdout 倾倒整份大文件或数百行原始日志，优先按行号定向查看或汇总验证结果。
- 若脚本提示尚未登录（`codex login`），暂停并请用户在终端运行一次 `codex login` 授权后再继续。

---

## Phase 4：Antigravity 独立终审与“说人话”汇报

`run-codex.sh` 执行完毕后，由 Antigravity 进行独立把关：

1. **零多余轮次极速复核（当轮直接交付）**：
   - `run-codex.sh` 输出已自带最终摘要、`git status --short`、`git diff --stat` 以及 **`git diff HEAD` 内联预览**；**若 Codex 现场自测已全绿且回传的 Diff 预览清晰无越界改动，严禁再额外调用 `run_command` 跑 `git status / git diff` 或重复读取文件——直接在当前轮次开口向用户交付汇报（立省一整轮等待）！**
   - 仅当 Diff 超过 120 行被截断且关键逻辑存疑、启用了 `--worktree` 需进对应 worktree 核对、或非 Git 目录需要核对变动文件时，才定向补跑一次检查。
2. **信任现场自测，不重复空跑**：
   - 若 Codex 在现场已跑通全部构建/测试且 Diff 干净，**直接进入汇报，不要重复重跑已全绿的测试**；仅当 Diff 有疑点或 Codex 遗漏关键验证时，由 Antigravity 补跑确认。
   - 若发现需求遗漏、逻辑偏差或测试报错，**不要由 Antigravity 自己上手改业务源码**（除非用户主动要求你接手）：将简明问题清单与报错信息写入 `<Artifact Directory Path>/scratch/codex_fix_instructions.md`，通过 `resume` 唤醒同一个 Codex 会话极速返修（必须透传 `--conv-id "conv-<当前对话ID>"` 及与 Phase 3 一致的 `--model` / `--effort` / `--tier` 参数，设置 `WaitMsBeforeAsync: 10000`、`NotificationTimeoutSeconds: 240`，最多 3 轮）：

```bash
<USER_HOME>/.gemini/config/plugins/codex-collaborator/skills/codex/scripts/run-codex.sh resume /absolute/path/to/workspace /absolute/path/to/artifact_dir/scratch/codex_fix_instructions.md /absolute/path/to/artifact_dir/scratch/codex_last_message.md --conv-id "conv-<当前对话ID>"
```

3. **按需回写共享状态 + 用“人话”直接交付**：
   - **共享项目状态回写（按需，不额外拖轮次）**：仅当工作区**原本已存在 `.agents/state.md`** 且本次完成了跨模块/里程碑级改动时，才精简更新（控制在 50 行内）；小改动、轻量操作或未开启共享工作区的项目**直接跳过**，立刻向用户汇报结果。
   - 摒弃生硬晦涩的终端日志堆砌，用通俗清晰的语言告诉用户：
     - **做好了什么**：实际实现的效果与使用方式；
     - **动了哪里**：新增/修改的核心文件列表（附可点击的 `file://` 链接）及各自作用；
     - **稳不稳**：构建与测试验收情况，以及值得留意的后续建议（如有）。
