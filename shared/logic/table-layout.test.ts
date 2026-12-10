import { describe, expect, it } from "vitest";
import type { UiNode } from "../core/types";
import { computeTableLayout } from "./table-layout";

describe("computeTableLayout", () => {
  it("keeps short left column compact even when another column contains an ultra-long URL", () => {
    const columns = ["类别", "已落地改动文件"];
    const rows = [
      [
        "修真 Bug (2项)",
        "[install.sh](file:///Users/bf/BFWork/Agents/super-long-path/scripts/install.sh#L1-L40) 与 [sync_skills.py](file:///Users/bf/BFWork/Agents/super-long-path/scripts/sync_skills.py)",
      ],
      [
        "剥离私有与特例 (3项)",
        "[bootstrap/AGENTS.md](file:///Users/bf/BFWork/Agents/super-long-path/bootstrap/AGENTS.md)",
      ],
      [
        "砍弱模型注意力税 (5项)",
        "[skills/ddw/body.md](file:///Users/bf/BFWork/Agents/super-long-path/skills/ddw/body.md)",
      ],
    ];

    const layout = computeTableLayout(columns, rows, 900, 1.15);
    expect(layout.overflows).toBe(false);
    expect(layout.tableWidth).toBe(900);
    // Short first column stays tight instead of stretching to 450px or 1200px.
    expect(layout.columnWidths[0]).toBeLessThan(230);
    expect(layout.columnWidths[0]).toBeGreaterThan(130);
    // Long second column absorbs the remaining width cleanly.
    expect(layout.columnWidths[1]).toBeGreaterThan(650);
  });

  it("fits a 4-column mixed table without unnecessary horizontal scroll when shrinkable", () => {
    const columns = ["状态", "模块", "耗时", "详细说明"];
    const rows = [
      ["通过", "auth", "12ms", "完成登录后写入 httpOnly cookie 并刷新会话缓存"],
      ["警告", "sync", "480ms", "增量同步超时一次后通过指数退避重试成功恢复"],
    ];

    const layout = computeTableLayout(columns, rows, 720, 1.15);
    expect(layout.overflows).toBe(false);
    expect(layout.tableWidth).toBe(720);
    expect(layout.columnWidths[0]).toBeLessThan(110);
    expect(layout.columnWidths[2]).toBeLessThan(110);
    expect(layout.columnWidths[3]).toBeGreaterThan(360);
  });

  it("bounds each column width and enables horizontal scroll for truly wide multi-column tables", () => {
    const columns = ["ID", "名称", "说明 A", "说明 B", "说明 C", "说明 D", "备注"];
    const rows = [
      [
        "#01",
        "任务一",
        "这是一段需要换行的较长描述文本内容用于测试多列排版行为",
        "这是另一段比较长的对比数据描述文本用于测试表格宽度计算",
        "第三段长文本内容测试上限保护不会撑爆表格",
        "第四段长文本内容测试滚动触发与紧凑短列并存",
        "短备注",
      ],
    ];

    const layout = computeTableLayout(columns, rows, 680, 1.15);
    expect(layout.overflows).toBe(true);
    expect(layout.columnWidths[0]).toBeLessThan(110);
    expect(layout.columnWidths[6]).toBeLessThan(120);
    // Long columns are capped so none explodes to 1000+ px.
    expect(Math.max(...layout.columnWidths)).toBeLessThanOrEqual(420);
  });

  it("keeps Badge columns compact", () => {
    const badge: UiNode = { kind: "node", type: "Badge", key: "b1", props: { text: "running", tone: "good" } };
    const layout = computeTableLayout(["服务", "状态", "地址"], [["genui", badge, "git:https://github.com/byfine/paseo-plugin-genui.git"]], 700, 1);
    expect(layout.overflows).toBe(false);
    expect(layout.columnWidths[1]).toBeLessThan(140);
    expect(layout.columnWidths[2]).toBeGreaterThan(350);
  });
});
