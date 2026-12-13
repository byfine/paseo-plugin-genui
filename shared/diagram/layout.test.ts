import { describe, expect, it } from "vitest";
import { parseFlowchart } from "./flowchart";
import { layoutFlowchart, type FlowLayout } from "./layout";

function expectWithinBounds(layout: FlowLayout) {
  for (const node of layout.nodes) {
    expect(node.x).toBeGreaterThanOrEqual(0);
    expect(node.y).toBeGreaterThanOrEqual(0);
    expect(node.x + node.width).toBeLessThanOrEqual(layout.width);
    expect(node.y + node.height).toBeLessThanOrEqual(layout.height);
  }
  for (const edge of layout.edges) {
    for (const seg of edge.segments) {
      expect(seg.x).toBeGreaterThanOrEqual(0);
      expect(seg.y).toBeGreaterThanOrEqual(0);
      expect(seg.x + seg.width).toBeLessThanOrEqual(layout.width);
      expect(seg.y + seg.height).toBeLessThanOrEqual(layout.height);
    }
    if (edge.arrowAt) {
      expect(edge.arrowAt.x).toBeGreaterThanOrEqual(0);
      expect(edge.arrowAt.y).toBeGreaterThanOrEqual(0);
      expect(edge.arrowAt.x).toBeLessThanOrEqual(layout.width);
      expect(edge.arrowAt.y).toBeLessThanOrEqual(layout.height);
    }
    if (edge.labelAt) {
      expect(edge.labelAt.x - edge.labelAt.width / 2).toBeGreaterThanOrEqual(0);
      expect(edge.labelAt.y - edge.labelAt.height / 2).toBeGreaterThanOrEqual(0);
      expect(edge.labelAt.x + edge.labelAt.width / 2).toBeLessThanOrEqual(layout.width);
      expect(edge.labelAt.y + edge.labelAt.height / 2).toBeLessThanOrEqual(layout.height);
    }
  }
}

describe("layoutFlowchart long-edge lanes and bounds", () => {
  const tallLoopSource = (direction: string) => `flowchart ${direction}
 A[你正常使用 Agent] --> B[执行、验证、交付]
 B --> C[产生实际结果]
 C --> D{出现值得学习的信号吗}
 D -->|没有| A
 D -->|有| E[保留原始依据]
 E --> F[分析原因与正常反例]
 F --> G[生成局部改进方案]
 G --> H[隔离环境对照验证]
 H --> I{确实有帮助吗}
 I -->|没有| J[记录失败条件]
 I -->|有| K[提交一条改进建议]
 K --> L[本人确认后试用]
 L --> A`;

  it("places TD back-edge lanes beside widestRow instead of totalDepth", () => {
    const chart = parseFlowchart(tallLoopSource("TD"));
    expect(chart).not.toBeNull();
    const layout = layoutFlowchart(chart!);

    const maxNodeRight = Math.max(...layout.nodes.map((n) => n.x + n.width));
    const longEdges = layout.edges.filter((e) => e.segments.length === 5);
    expect(longEdges).toHaveLength(2);

    // Both vertical return lanes sit just outside the widest node row, nowhere near total height.
    const laneXs = longEdges.map((e) => e.segments[2].x);
    for (const laneX of laneXs) {
      expect(laneX).toBeGreaterThan(maxNodeRight);
      expect(laneX).toBeLessThan(maxNodeRight + 100);
    }
    expect(layout.width).toBeLessThan(maxNodeRight + 120);
    expect(layout.height).toBeGreaterThan(1000);
    expectWithinBounds(layout);
  });

  it("keeps all nodes, segments, arrows, and labels inside canvas bounds for every direction", () => {
    for (const dir of ["TD", "TB", "BT", "LR", "RL"] as const) {
      const chart = parseFlowchart(tallLoopSource(dir));
      expect(chart).not.toBeNull();
      const layout = layoutFlowchart(chart!);
      expectWithinBounds(layout);
    }
  });

  it("shifts negative back-edge return segments into [0, width] x [0, height] in LR as well", () => {
    const chart = parseFlowchart("flowchart LR\n  A[Start] --> B[Work]\n  B --> C[End]\n  C -->|retry| A");
    expect(chart).not.toBeNull();
    const layout = layoutFlowchart(chart!);

    const backEdge = layout.edges.find((e) => e.from === "C" && e.to === "A");
    expect(backEdge).toBeDefined();
    expect(backEdge!.segments.length).toBe(5);
    expectWithinBounds(layout);
  });

  it("preserves tight bounds when no edges skip layers", () => {
    const chart = parseFlowchart("flowchart TD\n  A[One] --> B[Two]");
    expect(chart).not.toBeNull();
    const layout = layoutFlowchart(chart!);

    expect(Math.min(...layout.nodes.map((n) => n.x))).toBe(0);
    expect(Math.min(...layout.nodes.map((n) => n.y))).toBe(0);
    expectWithinBounds(layout);
  });
});
