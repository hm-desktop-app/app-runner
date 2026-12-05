# App Runner 评审响应

## 元信息

| 项目 | 内容 |
| --- | --- |
| 对应评审 | [`code-reviews/2026-12-05T12-25-28+0800_e12ee4/REVIEW.md`](REVIEW.md) |
| 评审对象提交 | `e12ee42e874217520d49c5de0b885bcf8e57aa5c` |
| 响应时间 | 2026-12-05T12:57:00+08:00（Asia/Hong_Kong，UTC+8） |
| 修复者 | lead（fixer） |
| 修复范围 | F1–F4、F6–F13 全部处理；F5 仅记录文档，交互留待产品裁决（见下） |

修复后工作区：`REVIEW.md`、`RESPONSE.md`、`scripts/` 探针脚本与全部修复（生产代码、测试、文档）在同一个提交内。`git status` 中既有的未跟踪目录 `.wix/`、`installer/` 与本轮无关，未纳入提交。

另外把 `internal/launcher/update.go`、`update_test.go` 的工作树行尾从 CRLF 归一为 LF（索引本就是 LF），使本机 `gofmt -l` 与提交内容一致。

## 逐项响应

### [P2][F1] 覆盖式更新遇到只读内容文件必然失败

- 位置：`internal/launcher/update.go`（`packageFiles.install`）
- 修复方式：覆盖已存在的普通文件前先 `os.Chmod(target, 0600)`，与同文件 `copyFile` 的做法一致，消除 Windows 只读属性导致的 `O_WRONLY` 打开失败。若 `chmod` 本身被 ACL 拒绝仍会在该文件处失败，但此时此前文件已写入、`content.bak` 完整，属既有的“失败保留备份”语义，未改为先解包暂存再整体换入。
- 验证：新增 `TestUpdateOverlayReplacesReadOnlyFile`（只读 `content/app.exe` + overlay 包，断言替换成功且备份保留原内容）；评审探针 `scripts/probe-updates.go` 的 F1 分支现在输出 `err=<nil> content="new"`。

### [P2][F2] `UNPKG` → `RMC` 顺序静默清空内容并报告成功

- 位置：`internal/launcher/model.go`（`ValidateUpdater`）、`internal/launcher/update.go`（`Update` 先校验后动内容）
- 修复方式：`ValidateUpdater` 记录是否已出现 `UNPKG`，其后出现的 `RMC` 返回“RMC 必须写在 UNPKG 之前”。`Update` 在打开包、改内容之前即调用校验，因此不再出现“清空成功”。前端编辑面板保存同样经过 `Validate`，会看到这条错误而不是静默写入。
- 验证：新增 `TestUpdateRejectsClearAfterInstall`（断言校验报错、`Update` 报错且 `content` 未被修改）；探针 F2 分支现在输出 `err=RMC 必须写在 UNPKG 之前 content=[app.exe] backup=""`。

### [P2][F3] 普通点击残留拖拽状态，外部拖放会改写错误应用的分类

- 位置：`frontend/src/app/library.ts`、`frontend/src/app/LibraryView.vue`
- 修复方式：删除 `mousedown` 时调用 `startDrag` 的路径，拖拽身份只由 `dragstart` 建立；`dragKey` 改为优先读取 `dataTransfer` 的 `text/plain`，`drag.appID` 仅作同一次拖拽内的缓存；`drop` 处理时清空 `drag.appID`/`drag.over`。
- 验证：UI 测试新增用例——选中一行后向「＋ 新建分类」投递一个外部 `File` 拖放，断言不会打开分类对话框；原有行拖到分类与「＋ 新建分类」的用例（`dragUntil`）继续通过。

### [P2][F4] UNC 应用库入口全部被判为无效

- 位置：`internal/launcher/platform_windows.go`（`finalPath`）
- 修复方式：抽出纯函数 `stripLongPathPrefix`：`\\?\UNC\server\share` 还原为 `\\server\share`，其余只去掉 `\\?\` 前缀。
- 验证：新增 `TestStripLongPathPrefix`，覆盖本地盘、UNC、已是普通路径三种输入。未验证：真实 UNC 共享上的运行时行为（本机无共享）。

### [P3][F5] 单击库行直接打开编辑面板（部分响应，未修复交互）

- 位置：`README.md`、`frontend/src/app/LibraryView.vue`
- 响应：单击打开右侧编辑面板是 `2026.11.18-2` 的既定交互（用户明确要求单击打开 dock），不回退为“单击只选中”。本轮只同步文档：操作表写明单击行为，以及第二次点击需在 220 ms 内到达才算双击启动。
- 遗留：评审指出的两点仍成立——(1) 面板遮罩覆盖底部选择栏，鼠标无法点选；“更新/运行/编辑/目录”按钮需先 Esc 关面板。(2) 系统双击阈值大于 220 ms 时，第一次单击已开面板，双击不会启动。两者是既有取舍，需产品裁决是否把“详情/编辑”分离。**本条留未修复，请下一轮给出 accept/reject。**

### [P3][F6] 单击后 220 ms 内离开应用库，会在命令中心弹出编辑面板

- 位置：`frontend/src/app/LibraryView.vue`（`onRowClick` 定时器）
- 修复方式：定时器回调增加 `shell.mode === 'library'` 判定；离开应用库（Esc/返回箭头）后不再打开面板，`onUnmounted` 原有的清理保留。
- 验证：UI 测试合成“点击行 + 立即 Esc”，等待 400 ms 后断言编辑面板未打开且已回到命令中心。

### [P3][F7] README 临时文件清单包含更新管线已不再创建的目录

- 位置：`README.md`
- 修复方式：清单改为当前实现实际产生的 `.app-runner-new-*`、`.content-backup-*`、`.app-runner-*` 与 `content.bak`；注明 `.content-source-*`、`.content-unpack-*` 只可能来自旧版本、扫描时清理。

### [P3][F8] 压缩包封套目录条目被保留为 content 里的空目录

- 位置：`internal/launcher/update.go`（`stripWrapper`）
- 修复方式：裁剪 `p.dirs` 时跳过名称等于封套名本身的条目（其去掉封套后没有对应路径）。
- 验证：新增 `TestUpdateDropsWrapperDirectoryEntry`（显式目录条目 + `Release/app.exe`），断言安装后 `content` 只有 `app.exe`、无空 `Release`；探针 F8 分支现在输出 `content=[app.exe]`。

### [P3][F9] `last_update_at` 用正则定位可能写进嵌套表

- 位置：`internal/launcher/category.go`（新增 `patchTopLevelString`）、`internal/launcher/store.go`（`setProfileValue`）
- 修复方式：把 `patchCategory` 的 parser 定位逻辑抽成 `patchTopLevelString(raw, key, value)`，按语法树只替换顶层 `KeyValue` 的值区域、缺失时置顶写入；`patchCategory` 与 `setProfileValue` 共用它。`setProfileValue` 写入后重新解析并校验顶级键值等于目标值，否则返回错误。
- 验证：新增 `TestSetProfileValueKeepsNestedTable`（嵌套表同名字段、注释、顶级键三者都正确）；探针 F9 分支现在 `rescan.LastUpdateAt` 有值，`[nested]` 的原值未被改写。

### [P3][F10] 前端/Go 残留死代码与仅测试使用的生产代码

- 位置：`frontend/src/state.ts`、`frontend/src/state.test.ts`、`frontend/src/ui.ts`、`frontend/src/app/boot.ts`、`internal/launcher/platform_windows.go`、`internal/launcher/platform_other.go`
- 修复方式：删除仅被测试引用的 `suggestedAppName` 及其用例、未被渲染的 `sun`/`moon` 图标、`boot.ts` 末尾无人消费的 `openCategoryDialog`/`openUpdateDialog` re-export、两处无调用点的 `quietCommand`。
- 验证：`vue-tsc`、ESLint、单测、`go vet` 均通过；全仓库已无上述符号引用。

### [P3][F11] 命令中心显示的快捷键 `N` / `L` / `,` 并未实现

- 位置：`frontend/src/app/boot.ts`、`README.md`
- 修复方式：在命令中心的按键分派里实现三键（仅非输入态、无修饰键时生效，并置于“把字符追加到搜索词”之前）；`F5` 刷新原本已实现，保持。README 操作表补一行说明。
- 验证：UI 测试在命令中心按 `L` 进入应用库、按 `N` 打开新建面板、按 `,` 打开设置面板（按键前先 `blur` 焦点，避免与搜索输入冲突）。

### [P3][F12] AGENTS.md / README 与当前验证流程、发版约定不一致

- 位置：`AGENTS.md`、`README.md`
- 修复方式：本地检查清单补 `npm run lint` 与 `run format:check`；Go 命令改为 `go test . ./internal/...`、`go vet . ./internal/...` 并说明 `./...` 会扫到 `frontend/node_modules` 内无关 Go 包；CI 描述补 ESLint、Prettier 与 Vite 生产构建；发版版本号规则改为日期式 `YYYY.MM.DD-N`，并注明 `file_version` 用点号分段的例外。

### [P3][F13] `Preload` 与首个 `Scan` 之间的 check-then-store 竞态

- 位置：`internal/launcher/store.go`（`Preload`/`Scan`）
- 修复方式：`Scan` 只有在 `scanned` 仍为 false 时才消费预热快照，否则丢弃并做真实扫描；`Preload` 写入快照后若发现 `scanned` 已置位（真实扫描已完成），用 `CompareAndSwap` 撤掉刚写入的快照。
- 验证：新增 `TestScanIgnoresExpiredPreload`（人为留下过期快照后，`Scan` 仍返回真实扫描结果）。该竞态窗口为微秒级逻辑竞态而非 data race，未在测试中稳定构造交错；本轮不引入仅为测试的注入钩子。

## 待确认项响应

1. 真实 WebView2 的窗口激活/失焦、DOM blur、自动隐藏与原生对话框遮挡：未改动、未验证，仍需 `scripts/native-test.ps1` 或手工确认。
2. `LauncherService.Confirm` 依赖 Wails 同步回调：未改动；评审已核对 `v3.0.0-beta.28` 的 `dialogs_windows.go` 成立，升级 Wails 时需要重新确认。
3. `[[related_links]]` 条目内的未知字段会在保存时丢失：未改动。README 的“保留可解析的未知字段”是否覆盖链接条目内部，需要产品确认后再决定是否扩大范围。
4. 发布资产 provenance：本轮未执行 `gh release view`，与本次改动无关。

## 验证记录（实际执行）

环境：Windows 11、pwsh 7、Go 1.27.4、Node v26.13.1、npm 12.0.2、Edge（Playwright headless）。均在仓库根目录、修复后的工作树上执行。

| 命令 | 结果 |
| --- | --- |
| `go test . ./internal/...` | exit 0（`internal/launcher` ok、`internal/singleinstance` ok） |
| `go vet . ./internal/...` | exit 0，无输出 |
| `gofmt -l`（模块内文件） | 除 `main.go`、`launcherservice.go` 的本机 CRLF 工作树残留（索引内容干净）外无输出；本轮已把 `update.go`、`update_test.go` 归一为 LF |
| `npm --prefix frontend test` | exit 0：11 tests / 11 pass（上轮 12 个，删除仅覆盖死代码 `suggestedAppName` 的 1 个用例） |
| `npm --prefix frontend run check` | exit 0（`vue-tsc --noEmit`） |
| `npm --prefix frontend run lint` | exit 0（ESLint） |
| `npm --prefix frontend run format:check` | exit 0（Prettier） |
| `npm --prefix frontend run build` | exit 0：117 modules，`index-*.js` 448.86 kB |
| `go build -tags server -o selfcheck/test-bin/app-runner-ui-test.exe .` + `$env:NODE_PATH=frontend\node_modules; node scripts/ui-test.cjs` | exit 0，`OK: all UI checks passed`（含 4 处新增回归：外部拖放不改分类、离开库后不弹面板、`N`/`L`/`,` 快捷键） |
| `go run` `scripts/probe-updates.go`（评审探针，按归档说明从 `selfcheck/probe` 运行） | F1 `err=nil content="new"`；F2 校验报错且内容未变；F8 `content=[app.exe]`；F9 顶层时间戳写回、嵌套字段保留——四项均不再复现 |

## 未验证项

- UNC 应用库的运行时行为（本机无 UNC 共享，仅单测覆盖前缀转换）。
- 真实 WebView2 的焦点/失焦、DOM blur、自动隐藏与原生对话框遮挡（同评审，需原生测试）。
- `wails3 build` 完整产物（图标、清单、版本资源）本轮未重跑；CI 会覆盖。
- 真实第三方 ZIP/7z 包与真实应用升级流程（沿用电测夹具与探针，同评审）。
