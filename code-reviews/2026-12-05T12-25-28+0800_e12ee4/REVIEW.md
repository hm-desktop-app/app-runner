# App Runner 代码评审

## 元信息

| 项目 | 内容 |
| --- | --- |
| 仓库路径 | `S:\local\repos\app-runner` |
| 完整提交 | `e12ee42e874217520d49c5de0b885bcf8e57aa5c` |
| 分支 | `main`（HEAD 带 annotated tag `v2026.11.18-2`） |
| 评审开始时间 | 2026-12-05T12:25:28+08:00（Asia/Hong_Kong，UTC+8） |
| 评审范围 | 全项目评审（101 个跟踪文件；27 个 Go 文件、26 个 frontend/src 文件）；变更级评审 `1853699..HEAD`（29 个提交，含 9 个版本/Release 提交）；复核上一轮 `130f899` 的修复 |
| 起始工作树状态 | `git status --porcelain` 仅输出 `?? .wix/`、`?? installer/`（此前探索残留，未跟踪，按 dirty 排除，不在评审范围）；无跟踪文件改动；HEAD = e12ee42 |
| 评审期间工作树状态 | 未修改任何跟踪文件；新增未跟踪的 `code-reviews/2026-12-05T12-25-28+0800_e12ee4/`；另有被 `.gitignore` 忽略的 `selfcheck/`（测试与探针产物）与重建的 `frontend/dist/`。评审结束时 `.wix/`、`installer/` 状态不变 |
| 行为契约 | `README.md` + `AGENTS.md`；`DESIGN.md` 不存在（已确认） |
| 上一轮记录 | `code-reviews/2026-11-13T01-31-14+0800_130f89/`：REVIEW.md 评审对象 `130f899`，RESPONSE.md 修复提交 `1853699` |

工作树行尾说明：`git ls-files --eol` 显示 4 个跟踪文件在工作树为 CRLF 而索引为 LF（`launcherservice.go`、`main.go`、`internal/launcher/update.go`、`internal/launcher/update_test.go`）；`core.autocrlf=true` 使 `git status` 判定干净，但本机 `gofmt -l` 会把它们列为未格式化。已用 `git show HEAD:<file>` 导出索引内容复核：**提交内容 gofmt 干净**，属本机工作树残留，不作为 finding。

评审方法：先读 README/AGENTS 与 `code-reviews/` 上一轮记录，再按提交组审阅 `1853699..HEAD` 的全部改动，最后通读 27 个 Go 文件与 26 个 frontend/src 文件；对可疑路径编写探针脚本（[`scripts/probe-updates.go`](scripts/probe-updates.go)、[`scripts/probe-library-drag.cjs`](scripts/probe-library-drag.cjs)）用真实 Go Store API 与真实 server + Edge 复现。未安装任何全局包，未执行 git 写操作。

## 变更级评审（1853699..HEAD）

| 提交组 | 结论 |
| --- | --- |
| `1853699` 上一轮修复（F1–F9） | 逐项复核见下节；修复总体成立，但 Vue 迁移后上一轮 F4 类死代码与 F6 类文档漂移重新出现（本轮 F10、F7/F12） |
| `aff4d64`…`e12ee42`（9 个版本/Release 提交） | `build/config.yml` 与 `build/windows/info.json` 三处版本号同步推进，命名改为日期式 `2026.11.18-2`；与 AGENTS.md 的发版约定不一致（F12）。CI 增加 ESLint、Prettier 与 Vite 构建，并把 vet/test 收窄到本仓库包（对 `node_modules` 中的 Go 文件做了规避） |
| `c990411` 重写更新管线 | 方向正确：替换更新改为目录 rename，覆盖更新只备份将被覆盖的文件，安装前完整校验包，PIN 顺序不再影响恢复。但引入 F1（只读文件）、F8（封套目录残留），并保留 F2（RMC 后置静默清空） |
| `8c540bf` 记录 `last_update_at`、启动调整 | 与 README 的 CLI 语义（只打开 shell、不执行入口）一致；新增 `setProfileValue` 以正则写 `last_update_at`（F9），`finalPath` 改成单次句柄解析但只在 `\\?\` 前缀分支上正确（F4 UNC 边界） |
| `cb54bac` 统一分类选择器、限制入口建议 | 与 README、单测、UI 测试一致（入口候选只取 content 与 content/bin） |
| `cee792f` 失焦补偿 | 新增 `WindowLostFocus` → 前端事件 + `modalDialogs` 计数跳过原生对话框；逻辑自洽，但 DOM blur 路径没有同类保护（待确认 1） |
| `6ff5897`…`05e90dd` 前端迁 Vue 3、拆分 store/sheet、ESLint/Prettier/vue-tsc | 前端整体重写为 Vue 3 组件与拆分模块（`frontend/src` 现有 26 个文件）；`npm run check`/`lint`/`format:check` 全部通过，行为大体等价。引入 F5（单击即编辑）、F6（延迟定时器跨视图泄漏）、F10（死代码）、F11（假快捷键），并遗留 F3（拖拽状态泄漏） |
| `2fc0ecc` README 与截图 | 更新了更新管线、CLI、建议更新等说明；临时文件清单未随 `c990411` 更新（F7），单击打开编辑面板未记录（F5） |
| `05e9797` 单击打开详情 dock | 见 F5、F6 |
| `a866579`、`bf76bde` 等 | 仅 .gitignore、测试路径与工具配置，未发现产品缺陷 |

## 上一轮 finding 复核

| 上一轮项 | 当前结论与证据 |
| --- | --- |
| F1 拖到「＋ 新建分类」未实现 | **已修复**。[LibraryView.vue:163-173](../../frontend/src/app/LibraryView.vue#L163-L173) 绑定 dragover/drop；[library.ts:91-96](../../frontend/src/app/library.ts#L91-L96) 以被拖行 ID 调 `openCategoryDialog`；[scripts/ui-test.cjs:388-398](../../scripts/ui-test.cjs#L388-L398) 覆盖。 |
| F2 只填名称的链接可被保存并成为报错按钮 | **已修复**。[sheet/state.ts:264](../../frontend/src/sheet/state.ts#L264) 保存时 `.filter(link => link.url)`；[CommandView.vue:36](../../frontend/src/app/CommandView.vue#L36) 预览跳过空地址；UI 测试 `ui-test.cjs:243-263` 覆盖。 |
| F3 忙碌态未覆盖编辑面板、保存可重入 | **已修复**。[sheet/state.ts:263](../../frontend/src/sheet/state.ts#L263)、[:286](../../frontend/src/sheet/state.ts#L286)、[:329](../../frontend/src/sheet/state.ts#L329) 均先判 `ctx.isBusy()`；[:196](../../frontend/src/sheet/state.ts#L196) 忙碌时 `requestClose` 返回 false；UI 测试 `ui-test.cjs:266-282` 验证双击保存只发一次 Save、保存中 Esc 不关闭。 |
| F4 残留死代码/仅测试使用的生产代码 | 上一轮删除项（`RefreshApp`、`age()`、`ui.dateTime`、`#context-menu`、`.hotkey-hint`、`.brand-name`）确认已删除；但前端迁移后出现同类残留 → 新 **F10**。 |
| F5 命令中心与库搜索两套逻辑 | **已修复**。[state.ts:67-69](../../frontend/src/state.ts#L67-L69) 抽出 `matches`，`visibleApps` 与 `rankApps` 共用；[state.test.ts:164-189](../../frontend/src/state.test.ts#L164-L189) 断言两者命中集合一致。 |
| F6 README/AGENTS 与实现不一致 | 上一轮修复成立（拼音、临时文件、CI `go vet`、清空搜索范围均已改）；后续更新管线与前端迁移产生新的文档漂移 → 新 **F7**、**F12**、**F5**。 |
| F7 崩溃遗留 `.app-runner-new-*` 永不回收 | **已修复**。[store.go:103](../../internal/launcher/store.go#L103) `scan` 调 `reclaimStaging`；[create.go:238-254](../../internal/launcher/create.go#L238-L254) 跳过当前会话 pending 的暂存；[create_test.go:79-100](../../internal/launcher/create_test.go#L79-L100) 覆盖崩溃回收与 pending 保留。 |
| F8 窗口激活清空搜索范围过宽 | **已修复**。[shell.ts:120-123](../../frontend/src/app/shell.ts#L120-L123) 仅命令中心清空；UI 测试 `ui-test.cjs:429-437` 验证库视图查询保留。 |
| F9 UI 测试断言消息写反 | **已接受为修复**：4 条消息改为描述失败状态（如 `a blank link is openable` 断言的是 `isDisabled()`），断言失败时语义正确；措辞与 RESPONSE 声称的 `must be disabled` 不同，但可接受。 |
| 上一轮待确认 1：真实 WebView2 激活事件 | **仍未验证**；本轮新增了 Go 侧 `WindowLostFocus` → 前端事件通路，但自动化仍只能合成 DOM 事件，见待确认 1。 |
| 上一轮待确认 2：`Confirm` 非阻塞 select | **未改动**。已核对 Wails `v3.0.0-beta.28` 的 `pkg/application/dialogs_windows.go`：`MessageBox` 返回后同步调用按钮回调，当前成立；升级风险仍在，见待确认 2。 |

## 发现

### [P2][F1] 覆盖式（无 RMC）更新遇到只读内容文件必然失败，且可能留下部分更新的内容

- 位置：[internal/launcher/update.go:542](../../internal/launcher/update.go#L542)（`install` 直接以 `O_WRONLY` 打开目标）、[internal/launcher/update.go:182-221](../../internal/launcher/update.go#L182-L221)（`backupOverwritten`）、对比同文件 [`copyFile`:293-300](../../internal/launcher/update.go#L293-L300)（覆盖前会 `os.Chmod(target, 0600)`）、[README.md:120](../../README.md#L120)（"覆盖更新只备份将被覆盖的文件"）。
- 触发条件：应用 `updater` 不含 `RMC`（覆盖更新），`content` 内某文件带只读属性（Windows `FILE_ATTRIBUTE_READONLY`，Go 侧即权限 0444），更新包内含同名文件。
- 实际结果：`os.OpenFile(target, O_CREATE|O_TRUNC|O_WRONLY, mode)` 返回 `Access is denied.`，`Update` 报 "更新失败：… 更新前的文件已保存在 <content.bak>"；排在只读文件之前的包内文件已被写入（部分更新），界面只显示失败与备份路径。重写前的实现（`git show 1853699:internal/launcher/update.go` 的 `unpack` → `copyTree` → `copyFile`）会在覆盖前 `chmod 0600`，因此这是 `c990411` 引入的回归。
- 证据（[`scripts/probe-updates.go`](scripts/probe-updates.go) F1 分支，只读 `content/app.exe` + overlay 包）：
  ```text
  F1 err=更新失败：open ...\app\content\app.exe: Access is denied.。更新前的文件已保存在 ...\app\content.bak content="original"
  ```
- 修复建议：`install` 覆盖已存在的普通文件前先 `os.Chmod(target, 0600)`（与 `copyFile` 一致），或改成"解包到暂存目录再整体换入"以避免部分更新；补一条只读文件的 overlay 更新单测。

### [P2][F2] updater 顺序 `UNPKG` → `RMC` 会把刚安装的内容清空却报告成功

- 位置：[internal/launcher/update.go:129-140](../../internal/launcher/update.go#L129-L140)（按声明顺序循环执行动作）、[internal/launcher/update.go:313-357](../../internal/launcher/update.go#L313-L357)（`clearContent`）、[frontend/src/sheet/EditUpdateTab.vue:28-60](../../frontend/src/sheet/EditUpdateTab.vue#L28-L60)（编辑面板允许任意顺序添加/调序）、[README.md:112-120](../../README.md#L112-L120)（只说明"按顺序执行"，未提示约束）。
- 触发条件：`updater = ["UNPKG","RMC"]`（用户按"先安装、再清理旧内容"的直觉排序）。
- 实际结果：`Update` 返回 `nil` 错误，`content` 被 `clearContent` 清空（仅保留 PIN 路径），`app.toml` 仍写入 `last_update_at`；前端提示"更新完成。备份保存在 …"。即静默清空应用内容并报告成功，用户需从 `content.bak` 手工恢复。
- 证据（探针 F2 分支）：
  ```text
  F2 err=<nil> content=[] backup="original"
  ```
- 修复建议：把 `RMC` 当作替换阶段的一部分（在解包动作之前执行）而不是动作序列中的一步；或在 `ValidateUpdater`/`Update` 中拒绝 `RMC` 出现在 `UNPKG` 之后的声明，并在编辑面板给出提示；另可在安装结束时校验 `content` 非空，否则报错。

### [P2][F3] 普通点击库行残留拖拽状态，之后任何外部拖放会静默改写该应用的分类

- 位置：[frontend/src/app/library.ts:67-76](../../frontend/src/app/library.ts#L67-L76)（`startDrag`/`endDrag`/`dragKey`）、[frontend/src/app/library.ts:77-96](../../frontend/src/app/library.ts#L77-L96)（dragover/drop 均优先使用 `drag.appID`）、[frontend/src/app/LibraryView.vue:41-50](../../frontend/src/app/LibraryView.vue#L41-L50)（`rowMouseDown` 在 mousedown 时就调用 `startDrag`）。
- 触发条件：单击任意应用行（只发生 mousedown → `startDrag`，没有 dragstart/dragend，`drag.appID` 永不清除），随后把文件（例如从资源管理器拖文件进窗口）或选中文本拖到侧栏分类，或拖到「＋ 新建分类」。
- 实际结果：`dragOverCategory` 因残留 `drag.appID` 非空而 `preventDefault`；drop 时 `dragKey` 优先返回残留 appID（而不是 `dataTransfer`），于是调用 `changeCategory(被点击的应用, 目标分类)`，静默改写**非拖动对象**的分类；拖到「＋ 新建分类」时对话框文案显示为"将“被点击的应用”移入新分类"。控制组（未先点击行）同样的外部拖放无任何效果。
- 证据（[`scripts/probe-library-drag.cjs`](scripts/probe-library-drag.cjs)）：
  ```text
  F3 control: alpha category unchanged = true
  F3 after click+external drop: beta moved into 工具 = true
  ```
- 修复建议：只在 `dragstart` 里设置 `drag.appID`（删除 `rowMouseDown` 的 `startDrag`），并在 `mouseup`/`click`/`endDrag` 统一清理；drop 时以 `event.dataTransfer.getData('text/plain')` 为准，`drag.appID` 仅作为同一次拖拽内的缓存。

### [P2][F4] 应用库位于 UNC 共享时所有入口都被判为无效，应用全部无法启动

- 位置：[internal/launcher/platform_windows.go:111-138](../../internal/launcher/platform_windows.go#L111-L138)（`finalPath`，[:134-136](../../internal/launcher/platform_windows.go#L134-L136) 只剥离 `\\?\`）、[internal/launcher/entry.go:54-72](../../internal/launcher/entry.go#L54-L72)（`checkedFile` 用 `finalPath` 解析后 `os.Stat`）、[internal/launcher/store.go:223-226](../../internal/launcher/store.go#L223-L226)（扫描时据此设置 `EntryValid`）。
- 触发条件：应用库路径为 UNC（`--app-dir \\server\share\Apps` 或 `USER_LOCAL_APP` 设为 UNC 路径）。
- 实际结果：`GetFinalPathNameByHandle` 对 UNC 路径返回 `\\?\UNC\server\share\...`；`finalPath` 仅去掉前 4 个字符，得到 `UNC\server\share\...`（缺少前导 `\\`）。`checkedFile` 随后对这条非法路径 `os.Stat` 必然失败 → 返回"入口文件不存在"，`EntryValid=false`、版本号为空 → 列表全部显示"入口缺失"，`Launch` 也因 `ResolveEntry` 失败而无法启动。映射网络驱动器（`Z:`）不受影响（返回 `\\?\Z:\...`）。
- 依据与限制：结论来自 Microsoft `GetFinalPathNameByHandle` 文档（UNC 返回 `\\?\UNC\...`）+ 上述代码路径；本机无 UNC 共享，未做运行时复现（见"未验证项"）。
- 修复建议：识别 `\\?\UNC\` 前缀并替换为 `\\`（或用 `filepath.EvalSymlinks` 统一入口解析，与 `Update` 已有的路径处理一致）；把前缀处理拆成纯函数并补 Windows 单测。

### [P3][F5] 单击库行直接打开编辑面板：底部选择栏无法用鼠标操作、慢双击无法启动、README 未记录

- 位置：[frontend/src/app/LibraryView.vue:66-83](../../frontend/src/app/LibraryView.vue#L66-L83)（单击 220ms 后 `openEdit`，双击时用 `clearTimeout` 取消）、[frontend/src/sheet/Sheet.vue:44-46](../../frontend/src/sheet/Sheet.vue#L44-L46) 与 [:97-120](../../frontend/src/sheet/Sheet.vue#L97-L120)（`sheet-scrim` 覆盖全窗口、`z-index: 30`，面板宽 412px）、[README.md:89-106](../../README.md#L89-L106)（操作表只写"双击 启动应用"，未提单击打开编辑面板）。
- 触发条件：在应用库中单击任意应用行。
- 实际结果：(1) 单击后编辑侧栏连同全窗口遮罩打开，底部选择栏的"更新/运行/编辑/目录"按钮被遮罩覆盖，鼠标无法点击；只想选中一行时须再按 Esc。(2) 系统双击间隔阈值大于 220ms 的用户双击启动时，第一次单击已打开编辑面板，第二次点击落在面板上也不会触发 dblclick，启动失败。(3) 该行为未写入 README，且 UI 集成测试自身引入 `selectOnly` 辅助函数（[scripts/ui-test.cjs:58-66](../../scripts/ui-test.cjs#L58-L66)）在每次点击后按 Esc 兜底，反证常规选择流程被改变。
- 修复建议：明确交互契约——推荐单击只选中、双击启动、行尾按钮/E 进入编辑；若确实要"单击看详情"，应把"详情"与"编辑"分离并去掉遮罩下的选择栏，同时更新 README 与 UI 测试。

### [P3][F6] 单击后 220ms 内离开应用库，会在命令中心弹出编辑面板

- 位置：[frontend/src/app/LibraryView.vue:66-83](../../frontend/src/app/LibraryView.vue#L66-L83)（定时器只在组件卸载、双击、再次单击时清理）、[frontend/src/app/boot.ts:54-68](../../frontend/src/app/boot.ts#L54-L68)（Esc 返回命令中心）、[frontend/src/app/library.ts:61-64](../../frontend/src/app/library.ts#L61-L64)（`goBack`）。
- 触发条件：单击库中应用行后，在 220ms 内按 Esc（或点返回箭头回到命令中心）。
- 实际结果：`rowClickTimer` 未随视图切换取消，定时器触发时 `sheetState.open === null` 成立，于是 `openEdit` 执行，编辑面板出现在命令中心上方（探针实测：`#sheet-layer.open` 计数 1，副标题为 "Alpha Editor"）。
- 证据（[`scripts/probe-library-drag.cjs`](scripts/probe-library-drag.cjs)）：
  ```text
  F6 edit dock opened after leaving the library = true subtitle = "Alpha Editor"
  ```
- 修复建议：定时器回调额外检查 `shell.mode === 'library'`；或在 `goBack`/`setMode` 时 `clearTimeout(rowClickTimer)`。

### [P3][F7] README 的临时文件清单包含更新管线已不再创建的目录

- 位置：[README.md:85](../../README.md#L85) 列出 `.content-source-*`、`.content-unpack-*`、`.content-backup-*`；当前实现只在 [internal/launcher/update.go:183](../../internal/launcher/update.go#L183) 创建 `.content-backup-*`，另由 `atomicWrite` 产生 `.app-runner-*` 临时文件；[internal/launcher/create.go:258-275](../../internal/launcher/create.go#L258-L275) 的 `reclaimUpdateStaging` 仍保留前两个前缀，仅为兼容旧版本残留。
- 触发条件：按 README 排查应用库中的临时目录/磁盘占用。
- 实际结果：`.content-source-*`、`.content-unpack-*` 在 `c990411` 重写后不再产生（改为直接读取来源、直接安装），文档描述的是已不存在的机制。
- 修复建议：README 改为实际产生的 `.content-backup-*`，并注明 `.content-source-*`/`.content-unpack-*` 只可能来自旧版本、会在扫描时清理；若不再需要兼容，可一并删除对应的清理分支。

### [P3][F8] 压缩包封套目录条目被保留为 content 里的空目录

- 位置：[internal/launcher/update.go:474-520](../../internal/launcher/update.go#L474-L520)（`stripWrapper`；[:507-510](../../internal/launcher/update.go#L507-L510) 对目录用 `TrimPrefix(relative, first+"/")`，名称为 `first` 的条目本身不匹配，被原样保留）、[:522-527](../../internal/launcher/update.go#L522-L527)（`install` 先按 `p.dirs` 建目录）。
- 触发条件：ZIP/7z 包含显式目录条目且所有内容共享单一顶层目录（常见打包工具会写入 `Release/` 条目），用于新建或更新。
- 实际结果：文件被正确去封套，但封套目录本身残留为空目录（探针 F8：`content=[Release/ app.exe]`）；覆盖更新多次可选地累积这类空目录。重写前实现（先解包到暂存目录、再拷贝单层子目录内容）不会残留。
- 证据（探针 F8 分支）：
  ```text
  F8 err=<nil> content=[Release/ app.exe]
  ```
- 修复建议：`stripWrapper` 裁剪 `p.dirs` 时跳过 `filepath.ToSlash(relative) == first` 的条目，只保留其子目录；补一条"含目录条目的封套包"单测。

### [P3][F9] `last_update_at` 用正则定位，可能写进嵌套表/多行字符串并覆盖用户未知字段

- 位置：[internal/launcher/store.go:265-294](../../internal/launcher/store.go#L265-L294)（`setProfileValue` 用 `(?m)^[ \t]*last_update_at[ \t]*=` 找首个行首匹配）、[internal/launcher/update.go:145](../../internal/launcher/update.go#L145)（更新成功后调用）；对比 [internal/launcher/category.go:31-73](../../internal/launcher/category.go#L31-L73) 的 `patchCategory` 用 `unstable.Parser` 精确定位，以及 `insertUUID` 写入后会重新解析校验。
- 触发条件：`app.toml` 中存在嵌套表内或字符串行首的 `last_update_at =`（例如其他工具写入的未知字段，`Save` 会原样保留这类顶层未知字段）。
- 实际结果：正则命中嵌套表里的键，把用户的值替换为时间戳，而**顶级** `last_update_at` 未写入；`Update` 返回成功且内存中的 `App.LastUpdateAt` 有值，但下次 `Scan` 读不到 → "建议更新"永远回退到 `content` 修改时间，同时静默改写用户字段（探针 F9：`rescan.LastUpdateAt=""`，`[nested]` 的值被改写为本次时间）。
- 证据（探针 F9 分支）：
  ```text
  F9 err=<nil> rescan.LastUpdateAt=""
  [nested]
  last_update_at = "2026-12-05T12:41:59+08:00"
  ```
- 修复建议：与 `patchCategory` 统一为 parser 定位的单一实现；写入后重新解析并校验"顶级键值等于目标值"，否则返回错误（沿用 `insertUUID` 的校验策略）。

### [P3][F10] 前端/Go 残留死代码与仅为测试存在的生产代码（上一轮 F4 的同类问题在迁移后重现）

- 位置与证据：
  - [frontend/src/state.ts:148-157](../../frontend/src/state.ts#L148-L157) `suggestedAppName`：仅 [state.test.ts:8](../../frontend/src/state.test.ts#L8) 与 [:95-96](../../frontend/src/state.test.ts#L95-L96) 使用；生产路径使用 [sheet/state.ts:430-438](../../frontend/src/sheet/state.ts#L430-L438) 的另一份 `suggestedName`（重复实现）。
  - [frontend/src/ui.ts:23-26](../../frontend/src/ui.ts#L23-L26) `sun`/`moon` 图标：全仓库无 `Icon name="sun"/"moon"` 使用（主题开关已改为 switch）。
  - [frontend/src/app/boot.ts:6](../../frontend/src/app/boot.ts#L6) 与 [:138](../../frontend/src/app/boot.ts#L138) 的 `openCategoryDialog`/`openUpdateDialog` re-export：无消费者（`main.ts` 只 import `start`）。
  - [internal/launcher/platform_windows.go:103](../../internal/launcher/platform_windows.go#L103) 与 [platform_other.go:56](../../internal/launcher/platform_other.go#L56) `quietCommand`：无调用点。
- 影响：与上一轮 F4 同类；`suggestedAppName` 还使"建议应用目录名"存在两份稍有差异的实现，后续修改容易漏改。
- 修复建议：删除无引用项；若需要改名逻辑，保留 `sheet/state.ts` 的实现并让单测引用它（或把纯函数移到 `state.ts` 后由生产代码调用）。

### [P3][F11] 命令中心显示的快捷键 `N` / `L` / `,` 并未实现

- 位置：[frontend/src/app/commands.ts:35](../../frontend/src/app/commands.ts#L35)、[:44](../../frontend/src/app/commands.ts#L44)、[:62](../../frontend/src/app/commands.ts#L62) 定义 `key`，[frontend/src/app/CommandView.vue:86](../../frontend/src/app/CommandView.vue#L86) 把它渲染为行尾按键提示；[frontend/src/app/boot.ts:31-117](../../frontend/src/app/boot.ts#L31-L117) 的 `onKeyDown` 只有 Ctrl+K/Ctrl+F/F5/Esc/方向键/Enter/E 分支，未处理 `n`/`l`/`,`。
- 触发条件：在命令中心按 N、L 或逗号。
- 实际结果：不会新建应用 / 打开应用库 / 打开设置；在搜索框聚焦时字符进入搜索词，在非输入框焦点时走 `boot.ts:111-116` 追加到搜索词。界面展示的快捷键与实际行为不符（刷新命令的 F5 是已实现的特例）。
- 修复建议：在 `onKeyDown` 中按模式实现这些键（或让 `commands.ts` 的 `key` 只用于已实现的命令），并同步 README 的操作表。

### [P3][F12] AGENTS.md / README 与当前验证流程、发版约定不一致

- 位置与证据：
  - [AGENTS.md:11-16](../../AGENTS.md#L11-L16) 的"改动后至少执行"缺 `npm --prefix frontend run lint` 与 `run format:check`，而 CI（[.github/workflows/build.yml:44-53](../../.github/workflows/build.yml#L44-L53)）会执行且失败即中止 → 按 AGENTS 执行仍可能让 CI 失败。
  - [AGENTS.md:28](../../AGENTS.md#L28) 写"CI 只做构建、`go vet`、Go 测试与前端单测"，实际还执行 ESLint、Prettier 与 Vite 生产构建（`build.yml:44-53`）。
  - [AGENTS.md:31-34](../../AGENTS.md#L31-L34) 要求三处版本号统一为 `X.Y.Z`（不带 v），当前发布式为日期式：`build/config.yml` 的 `info.version = "2026.11.18-2"`，`build/windows/info.json` 的 `ProductVersion = "2026.11.18-2"`、`file_version = "2026.11.18.2"`（Windows 版本资源要求点号分段），文档既未描述新格式也未说明例外。
  - [README.md:124-132](../../README.md#L124-L132) 与 [AGENTS.md:14-15](../../AGENTS.md#L14-L15) 仍写 `go test ./...` / `go vet ./...`；本机安装前端依赖后 `./...` 会扫到 `frontend/node_modules/flatted/golang/pkg/flatted`（本次 `go test ./...` 输出中可见），而 CI 已改为 `go vet . ./internal/...` / `go test . ./internal/...`（`build.yml:56-61`）。本地与 CI 的验证范围不一致。
- 影响：文档是行为契约（AGENTS.md 自身要求"文档只描述当前实现"）；贡献者按文档执行会与 CI 结果不一致，发版者按文档会写错版本号格式。
- 修复建议：同步 AGENTS 的本地检查清单与 CI 描述；版本号格式写明日期式规则及 `file_version` 点号例外；把 vet/test 命令改为与 CI 相同的包范围（或注明 `./...` 会包含 node_modules 内 Go 包）。

### [P3][F13] `Preload` 与首个 `Scan` 之间存在 check-then-store 竞态，可能让后续刷新拿到启动期快照

- 位置：[internal/launcher/store.go:63-69](../../internal/launcher/store.go#L63-L69)（`Preload`：`scan(false)` 返回后先判 `s.scanned.Load()` 再 `s.preloaded.Store`，两步非原子）、[:71-77](../../internal/launcher/store.go#L71-L77)（`Scan` 先 `Swap(nil)`）、[:186-190](../../internal/launcher/store.go#L186-L190)（真实扫描置 `scanned`）。
- 触发条件：`Preload` 的扫描返回、判 `scanned` 为 false 之后被抢占；同一时间前端首次 `Scan()` 完成真实扫描并置 `scanned=true`（同时把 `preloaded` 置 nil）；`Preload` 恢复后把**过期快照**写入 `preloaded`。
- 实际结果：下一次 `Scan()`（例如用户按 F5）会 `Swap` 出该过期快照并直接返回，UI 展示启动期数据且不触发新扫描；窗口极窄（微秒级），两次扫描通常读同一磁盘状态，实际影响小。
- 说明：该竞态是逻辑竞态（非 data race），未在 `-race` 下复现；从代码路径可证。
- 修复建议：在互斥区内用 `scanned.CompareAndSwap(false, true)` 判定后再 `Store`，或把"是否已被消费"与"快照"放入同一原子结构；补一个并发单测（`Preload` 与 `Scan` 交错）。

## 待确认

1. **真实 WebView2 的窗口激活/失焦行为仍未自动验证**：本轮新增 [main.go:118-126](../../main.go#L118-L126) 的 `WindowLostFocus` → 前端事件，配合 [launcherservice.go:22-27](../../launcherservice.go#L22-L27) 的 `modalDialogs` 计数跳过原生对话框；但 UI 测试仍只合成 DOM `focus` 事件。另：`modalDialogs` 只保护 Go 侧事件，前端 [boot.ts:12-18](../../frontend/src/app/boot.ts#L12-L18) 的 DOM `blur` 路径没有同等保护——若开启"运行后隐藏"时原生错误/确认对话框触发 DOM blur，窗口可能在对话框背后被隐藏。需要 `scripts/native-test.ps1` 或手工验证。
2. **`LauncherService.Confirm` 依赖 Wails 同步回调**：[launcherservice.go:89-104](../../launcherservice.go#L89-L104) 用非阻塞 `select` 取值；已核对 `v3.0.0-beta.28` Windows 实现（`dialogs_windows.go`：`MessageBox` 返回后同步调用按钮回调）当前成立，但属隐式依赖，升级 Wails 或换平台后可能恒返回 false。
3. **README "保存保留可解析的未知字段"的边界**：顶层未知键确实保留，但 `[[related_links]]` 条目内的未知键会在保存时被丢弃（临时 Go 探针观察：`icon='custom.ico'` 消失；[store.go:325-341](../../internal/launcher/store.go#L325-L341) 用类型化值覆写 `related_links`）。是否属于该承诺范围需要产品确认。
4. **发布资产 provenance**：本轮未用 `gh` 核查 `v2026.11.18-2` 的 Release 资产（只读操作可用，但与本轮改动无关，未执行）。

## 验证记录（实际执行）

环境：Windows 11、pwsh 7、Go 1.27.4（本机工具链，项目要求 1.25+）、Node v26.13.1、npm 12.0.2、Edge 159.0.4402.36（Playwright headless）。均在仓库根目录、HEAD = e12ee42、工作树无跟踪文件改动时执行。

| 命令 | 结果 |
| --- | --- |
| `go test ./...` | exit 0：`app-runner`（no test files）、`frontend/node_modules/flatted/golang/pkg/flatted`（no test files，见 F12）、`internal/launcher` ok 4.806s、`internal/singleinstance` ok 0.915s |
| `go vet ./...` | exit 0，无输出 |
| `npm --prefix frontend test` | exit 0：12 tests / 12 pass（`node --test src/state.test.ts`） |
| `npm --prefix frontend run check` | exit 0（`vue-tsc --noEmit`） |
| `npm --prefix frontend run lint` | exit 0（ESLint，无输出） |
| `npm --prefix frontend run format:check` | exit 0（Prettier：`All matched files use Prettier code style!`） |
| `npm --prefix frontend run build` | exit 0：117 modules，`index-*.js` 448.96 kB（gzip 199.61 kB）、CSS 34.93 kB |
| `go build -tags server -o selfcheck/test-bin/app-runner-ui-test.exe .` | exit 0 |
| `$env:NODE_PATH=frontend\node_modules; node scripts/ui-test.cjs` | exit 0，`OK: all UI checks passed`（在本次重建的 `frontend/dist` 与 server 构建上运行） |
| `gofmt -l`（对索引内容导出的副本） | 无输出；直接对工作树执行时 4 个 CRLF 残留文件被标记（见元信息，属本机残留） |
| `go run` [`scripts/probe-updates.go`](scripts/probe-updates.go)（拷贝到 `selfcheck/probe/` 运行） | 见 F1/F2/F8/F9 证据块，全部复现 |
| `node code-reviews/…/scripts/probe-library-drag.cjs` | 见 F3/F6 证据块，全部复现 |

探针与测试产物均位于被 gitignore 的 `selfcheck/` 与本次评审目录；未改动任何产品/测试代码，未执行 git 写操作。

## 未验证项

- `wails3 build`（完整产物、图标、版本资源）：按任务要求未执行；CI 的 `.syso` 生成流程未在本轮复核。
- `scripts/native-test.ps1`（原生窗口/托盘/单实例/关闭隐藏）：未执行（会打开真实窗口），因此待确认 1 只能留待原生验证。
- 真实 WebView2 的窗口焦点、DOM blur、自动隐藏与原生对话框遮挡关系（同上）。
- UNC 应用库（F4）：本机无 UNC 共享，未做运行时复现，结论为代码 + Windows API 语义推导。
- 真实第三方 ZIP/7z 包（含目录条目、只读属性、GBK 文件名）与真实应用升级流程：仅用测试夹具与探针构造的包验证。
- `gh release view v2026.11.18-2` 的 Release 资产核查未在本轮执行。
