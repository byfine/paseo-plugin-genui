# Customizations

## Fork 关系
- **本仓库**：`byfine/paseo-plugin-genui`
- **上游源仓库**：`anh-chu/paseo-plugin-genui`
- **当前已同步上游基线**：`cd50b2a`（`0.3.3`）

## 当前保留的本地定制
1. **`7937b62`** — `feat: add font scaling, pop-out modal, persistent horizontal scrollbars, fullscreen Mermaid pan/zoom, and multi-select FollowUps`
   - **核心改动文件**：`client/font-scale.ts`、`client/hscroll.tsx`、`client/ui-text.tsx`、`client/settings.tsx`、`client/live-ui.tsx`、`client/web.ts`、`client/components/diagram.tsx`、`client/components/inputs.tsx`、`shared/logic/ui-prefs.ts`、`shared/logic/ui-prefs.test.ts` 等（共 22 个文件）。
   - **定制内容**：支持字体缩放、弹出大图/模态框、持久横向滚动条、全屏 Mermaid 缩放拖拽、以及多选 FollowUps。
2. **`99dd310`** — `feat: add plus button on FollowUps to append prompts to composer on new lines`
   - **核心改动文件**：`client/components/inputs.tsx`、`client/live-ui.tsx`、`client/runtime.ts`、`index.client.tsx`、`shared/logic/ui-prefs.ts`、`shared/logic/ui-prefs.test.ts`。
   - **定制内容**：在 `FollowUps` 上增加 `+` 按钮，将提示词追加到输入框新行。
3. **`b80bad5`** — `fix: eliminate infinite RPC useEffect loops in Changes, Threads, and MapView`
   - **核心改动文件**：`client/components/project.tsx`、`client/components/media.tsx`、`client/components/effect-stability.test.ts`。
   - **定制内容**：修复 `Changes`、`Threads`、`MapView` 组件中的无限 RPC `useEffect` 循环。
4. **`4038c94`** — `fix: pass windowsHide: true when spawning git and gh on Windows`
   - **核心改动文件**：`server/project.ts`。
   - **定制内容**：在调用 `git` / `gh` 子进程时传入 `windowsHide: true`，避免 Windows 下无控制台 GUI 进程闪现黑色命令行窗口。
5. **`908e5e2`** — `fix: compute content-aware compact column widths for Table`
   - **核心改动文件**：`shared/logic/table-layout.ts`、`shared/logic/table-layout.test.ts`、`client/components/data.tsx`。
   - **定制内容**：为 `Table` 引入基于内容 CJK/ASCII 视觉宽度与 `fontScale` 的紧凑智能列宽算法，消除横向滚动容器内 `flex: 1` 导致的短列被长 URL 等宽拉伸问题，并为长文本单元格启用安全折行与顶部对齐。
6. **`972c650`** — `feat: unify default Windows thread storage dir and add configurable storageDir setting`
   - **核心改动文件**：`server/data-source.ts`、`server/pick-folder.ts`、`shared/settings.ts`、`shared/rpc.ts`、`index.server.ts`、`client/settings.tsx`、`shared/genui.test.ts`。
   - **定制内容**：修复 Windows 下默认存储路径硬编码 `/tmp/opencode/genui-storage` 导致每个工作盘符根目录都生成 `X:\tmp` 的问题（Windows 默认统一改到 `path.join(os.tmpdir(), "paseo-genui-storage")`）；在设置页 `Files` 分区新增 `Thread storage directory` 配置项与原生文件夹选择按钮（`Browse…`），支持自定义绝对路径与 `~` 展开，留空恢复默认。

## 淘汰 / 回退上游评估标准
- 每次拉取上游前，对比上游是否原生修复了上述 RPC 循环问题，或实现了更优雅的同类 UI 能力（字体缩放、全屏 Mermaid 交互、FollowUps 交互、横向滚动等）。
- 若上游实现更优，则保留上游版本、淘汰对应本地定制，并在本文档中记录原因。
