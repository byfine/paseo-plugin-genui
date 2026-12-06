import { describe, expect, it } from "vitest";
import { parseFlowchart } from "../diagram/flowchart";
import { fitScale, measureNode, measureTextWidth, MIN_SCALE } from "../diagram/layout";
import { fitBothScale } from "../diagram/zoom";
import {
  appendComposerLine,
  clampFontScale,
  composeFollowUpSelection,
  FONT_SCALE_DEFAULT,
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  formatFontScale,
  scaleSize,
  stepFontScale,
} from "./ui-prefs";

describe("font scale helpers", () => {
  it("clamps and steps font scale cleanly within bounds", () => {
    expect(clampFontScale(Number.NaN)).toBe(FONT_SCALE_DEFAULT);
    expect(clampFontScale(0.1)).toBe(FONT_SCALE_MIN);
    expect(clampFontScale(5)).toBe(FONT_SCALE_MAX);
    expect(stepFontScale(1, 1)).toBe(1.1);
    expect(stepFontScale(1, -1)).toBe(0.9);
    expect(formatFontScale(1.15)).toBe("115%");
    expect(scaleSize(12, 1.25)).toBe(15);
  });
});

describe("composeFollowUpSelection", () => {
  it("returns empty string for no items, verbatim for one, numbered list for multiple", () => {
    expect(composeFollowUpSelection([])).toBe("");
    expect(composeFollowUpSelection(["  只看这一条  "])).toBe("只看这一条");
    expect(composeFollowUpSelection(["调大走位幅度", "提交并 push 到 main"])).toBe(
      "1. 调大走位幅度\n2. 提交并 push 到 main",
    );
  });
});

describe("appendComposerLine", () => {
  it("places first prompt directly and appends subsequent clicks on new lines", () => {
    expect(appendComposerLine("", "第一条提示词")).toBe("第一条提示词");
    expect(appendComposerLine("   ", "第一条提示词")).toBe("第一条提示词");
    expect(appendComposerLine("第一条提示词", "第二条提示词")).toBe("第一条提示词\n第二条提示词");
    expect(appendComposerLine("第一条提示词\n\n", "第二条提示词")).toBe("第一条提示词\n第二条提示词");
    expect(appendComposerLine("第一条提示词\n第二条提示词", "第三条提示词")).toBe(
      "第一条提示词\n第二条提示词\n第三条提示词",
    );
  });
});

describe("Mermaid diagram CJK & newline layout", () => {
  it("converts literal \\n sequences in node labels to real line breaks", () => {
    const parsed = parseFlowchart(
      'flowchart LR\n  A["1. 漏改 IsGoodAttackWindow\\n且 MoveTarget=0.475m 继续贴脸"] --> B[完成]',
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.nodes[0]!.label).toBe("1. 漏改 IsGoodAttackWindow\n且 MoveTarget=0.475m 继续贴脸");
  });

  it("allocates wider boxes for CJK text than ASCII text of the same code-point count", () => {
    expect(measureTextWidth("中文节点标题")).toBeGreaterThan(measureTextWidth("abcdef"));
    const cjkBox = measureNode({ id: "a", label: "第一行中文\n第二行中文", shape: "rect" });
    const singleBox = measureNode({ id: "b", label: "第一行中文", shape: "rect" });
    expect(cjkBox.height).toBeGreaterThan(singleBox.height);
    expect(cjkBox.width).toBeGreaterThan(80);
  });

  it("keeps inline readability floor and fits full diagram in fullscreen viewport", () => {
    expect(MIN_SCALE).toBeGreaterThanOrEqual(0.8);
    expect(fitScale(600, 1600)).toBe(MIN_SCALE);
    const fullScale = fitBothScale({ width: 1400, height: 420 }, { width: 1200, height: 800 }, 32);
    expect(1400 * fullScale).toBeLessThanOrEqual(1200 - 64 + 0.01);
    expect(420 * fullScale).toBeLessThanOrEqual(800 - 64 + 0.01);
  });
});
