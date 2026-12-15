# Customizations

## Fork 关系
- **本仓库**：`byfine/paseo-plugin-genui`
- **上游源仓库**：`anh-chu/paseo-plugin-genui`
- **当前已同步上游基线**：`675d62b`（同步日期：`2026-12-13`）

## 当前保留的本地定制
1. **`7937b62`** — `feat: add font scaling, pop-out modal, persistent horizontal scrollbars, fullscreen Mermaid pan/zoom, and multi-select FollowUps`
   - **核心改动文件**：`client/font-scale.ts`、`client/hscroll.tsx`、`client/ui-text.tsx`、`client/settings.tsx`、`client/live-ui.tsx`、`client/web.ts`、`client/components/diagram.tsx`、`client/components/inputs.tsx`、`shared/logic/ui-prefs.ts`、`shared/logic/ui-prefs.test.ts` 等。
   - **定制内容**：支持字体缩放、弹出大图/模态框、持久横向滚动条、全屏 Mermaid 缩放拖拽、以及多选 FollowUps。
   - **2026-12-13 合并说明**：`shared/diagram/layout.ts` 已全面采纳上游 `#34`（`280b531` CJK 码点测宽与边标签避让布局），淘汰原本地 `measureTextWidth` 与 `MIN_SCALE=0.8` 补丁；`client/components/diagram.tsx` 保留全屏缩放拖拽 Modal、`useFontScale()` 与 `HorizontalScroll`，并在 `EdgeView` 叠加合入 `#34` 的居中标签盒与 `EDGE_LABEL_FONT`；`client/components/image-lightbox.tsx` 已自动合入 `#12`（`6e35977` `SafeAreaView`）。
2. **`99dd310`** — `feat: add plus button on FollowUps to append prompts to composer on new lines`
   - **核心改动文件**：`client/components/inputs.tsx`、`client/live-ui.tsx`、`client/runtime.ts`、`index.client.tsx`、`shared/logic/ui-prefs.ts`、`shared/logic/ui-prefs.test.ts`。
   - **定制内容**：在 `FollowUps` 上增加 `+` 按钮，将提示词追加到输入框新行。
3. **`b80bad5`** — `fix: eliminate infinite RPC useEffect loops in Changes, Threads, and MapView`
   - **核心改动文件**：`client/components/media.tsx`、`client/components/effect-stability.test.ts`（`project.tsx` 中的 `Changes`/`Threads` 循环修复已于 2026-12-13 采纳上游 `#33` `6c487fe` 并淘汰本地旧补丁）。
   - **定制内容**：继续保留 `MapView`（`client/components/media.tsx`）的 `placesKey`/`tileData` 依赖稳定化修复，以及 `Transcript`（`client/components/project.tsx`）在早退前无条件调用 `useMemo` 的 Hooks 顺序保护。
4. **`4038c94`** — `fix: pass windowsHide: true when spawning git and gh on Windows`
   - **核心改动文件**：`server/project.ts`。
   - **定制内容**：在调用 `git`（`runGit`）与 `gh`（`readProjectPullRequest`，已叠加到上游 `#42` `7ee51dd`）子进程时传入 `windowsHide: true`，避免 Windows 下无控制台 GUI 进程闪现黑色命令行窗口。
5. **`908e5e2`** — `fix: compute content-aware compact column widths for Table`
   - **核心改动文件**：`shared/logic/table-layout.ts`、`shared/logic/table-layout.test.ts`、`client/components/data.tsx`。
   - **定制内容**：保留基于 CJK/ASCII 视觉宽度（复用上游 `textWidth`）与 `useFontScale()` 的 `computeTableLayout`、`HorizontalScroll` 与 Web 折行样式；2026-12-13 同步时在 `data.tsx` 叠加吸纳了上游 `#48`（`46261b1` 数组单元格横排 `flexWrap` 渲染）、`bda4efd`（`selectable`）与右侧溢出渐隐提示（暂未采用上游 `table-widths.ts`）。
6. **`972c650`** — `feat: unify default Windows thread storage dir and add configurable storageDir setting`
   - **核心改动文件**：`server/data-source.ts`、`server/pick-folder.ts`、`shared/settings.ts`、`shared/rpc.ts`、`index.server.ts`、`client/settings.tsx`、`shared/genui.test.ts`。
   - **定制内容**：保留 Windows 默认 `os.tmpdir()/paseo-genui-storage` 路径、可配置 `storageDir` 设置、`~` 展开与无盘符裸路径拦截（覆盖上游 `cd2264b` 单行 `path.resolve`）；`shared/settings.ts` 已叠加保留 `storageDir`、`autoRepair`（`d63771b`）与 `sidebarItem`（`c76e403`）。
7. **`bd84f4f`** — `fix(diagram): anchor long-edge lanes to widestRow and include edge geometry in layout bounds`
   - **核心改动文件**：`shared/diagram/layout.ts`、`shared/diagram/layout.test.ts`。
   - **定制内容**：将跨层长边（`longEdges`）回环通道统一锚定至 `widestRow + LANE_GAP * (index + 1)`，避免纵向流程图（`TD`/`TB`）因使用 `totalDepth` 导致通道偏移；并将边的线段（`segments`）与箭头坐标（`arrowAt`）纳入 `minX`/`minY`/`maxX`/`maxY` 布局边界计算，防止长边或箭头被裁剪。
8. **`20872c5`** — `feat(validate): warn on unbound derived $state and clarify $ syntax in instructions`
   - **核心改动文件**：`shared/core/validate.ts`、`shared/instructions.ts`、`shared/genui.test.ts`。
   - **定制内容**：在静态校验中收集输入组件与 `Set()` 绑定的可变状态（`mutableStateNames`），当 `$name` 依赖更早声明的状态（含经由命名变量传递依赖）且未被任何输入或 `Set()` 绑定时发出 `warning`（提示改用无 `$` 的派生变量）；同时在 `UI_REFERENCE` 与 `AGENT_INSTRUCTIONS` 中明确 `$x` 仅用于可变状态、派生值应省略 `$`。

## 淘汰 / 回退上游评估标准
- **Diagram 与全屏/滚动/字号**：若上游原生提供全屏 Mermaid 交互、字号缩放或持久横向滚动条，则评估淘汰 `7937b62` 对应模块；若上游在 `shared/diagram/layout.ts` 修复长边 `widestRow` 锚定与边几何边界裁剪，则淘汰 `bd84f4f`。
- **MapView / Transcript**：若上游后续在 `MapView` 稳定化 `places`/`tileData` 依赖并保证 `Transcript` Hooks 顺序，则淘汰 `b80bad5` 剩余补丁。
- **Table 列宽**：若上游 `table-widths.ts` 后续补齐 CJK 视觉宽度区分、`fontScale` 联动及长 URL 折行，则淘汰 `table-layout.ts` 回退上游实现。
- **Windows 兼容（`windowsHide` / `storageDir`）**：若上游原生在所有 `git`/`gh` 子进程注入 `windowsHide: true` 且提供基于 `os.tmpdir()` 与可配置存储目录的 Windows 方案，则淘汰 `4038c94` / `972c650`。
- **派生 `$state` 校验与语法提示**：若上游原生加入未绑定派生 `$state` 告警及对应的指令澄清，则淘汰 `20872c5`。
