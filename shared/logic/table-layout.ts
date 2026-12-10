import type { Value } from "../core/types";
import { measureTextWidth } from "../diagram/layout";
import { isNode, optionalText, text } from "./values";

export interface TableLayoutResult {
  /** Pixel width for each column, aligned across header and all rows. */
  readonly columnWidths: readonly number[];
  /** Total pixel width of the table. */
  readonly tableWidth: number;
  /** Whether the table requires horizontal scrolling inside the available width. */
  readonly overflows: boolean;
}

const CELL_PADDING_X = 20;
const BASE_MIN_COL = 60;
const BASE_SHORT_LIMIT = 220;
const BASE_LONG_MIN = 140;
const BASE_COL_CAP = 360;
const BASE_NODE_DEFAULT = 150;

function estimateTextBlockWidth(raw: string, fontScale: number): number {
  const lines = raw.split(/\r?\n/);
  let maxLine = 0;
  for (const line of lines) {
    const w = measureTextWidth(line) * fontScale;
    if (w > maxLine) maxLine = w;
  }
  return maxLine;
}

function estimateCellNaturalWidth(cell: Value | undefined, fontScale: number): number {
  if (cell === undefined || cell === null) return 0;
  if (isNode(cell)) {
    switch (cell.type) {
      case "Badge": {
        const label = text(cell.props.text);
        return Math.max(56 * fontScale, estimateTextBlockWidth(label, fontScale) + 28 * fontScale);
      }
      case "Icon":
        return 36 * fontScale;
      case "Sparkline":
      case "Progress":
        return 125 * fontScale;
      case "File": {
        const p = optionalText(cell.props.path) ?? "";
        const base = p.split(/[\\/]/).pop() ?? p;
        return Math.min(BASE_COL_CAP * fontScale, estimateTextBlockWidth(base, fontScale) + 34 * fontScale);
      }
      case "Button": {
        const label = text(cell.props.label);
        return estimateTextBlockWidth(label, fontScale) + 34 * fontScale;
      }
      default:
        return BASE_NODE_DEFAULT * fontScale;
    }
  }
  return estimateTextBlockWidth(text(cell), fontScale);
}

/**
 * Computes compact, content-aware column widths for a Table so short columns stay
 * tight to their content while long-text columns take remaining space and wrap cleanly
 * instead of forcing every flex:1 column to stretch to the longest unbreakable URL.
 */
export function computeTableLayout(
  columns: readonly string[],
  rows: readonly (readonly (Value | undefined)[])[],
  availableWidth: number,
  fontScale = 1,
): TableLayoutResult {
  const count = columns.length;
  if (count === 0) return { columnWidths: [], tableWidth: Math.max(0, Math.round(availableWidth)), overflows: false };

  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  const minCol = Math.round(BASE_MIN_COL * scale);
  const shortLimit = Math.round(BASE_SHORT_LIMIT * scale);
  const longMin = Math.round(BASE_LONG_MIN * scale);
  const colCap = Math.round(BASE_COL_CAP * scale);
  const padX = Math.round(CELL_PADDING_X * Math.min(1.25, Math.max(0.9, scale)));

  interface ColMetric {
    minW: number;
    targetW: number;
    grow: number;
    isShort: boolean;
  }

  const metrics: ColMetric[] = columns.map((col, cIdx) => {
    const headerW = estimateTextBlockWidth(col, scale) * 0.96 + padX;
    let maxContentW = 0;
    for (const row of rows) {
      const w = estimateCellNaturalWidth(row[cIdx], scale) + padX;
      if (w > maxContentW) maxContentW = w;
    }
    const naturalW = Math.max(headerW, maxContentW);
    const isShort = naturalW <= shortLimit;

    if (isShort) {
      const targetW = Math.max(minCol, Math.ceil(naturalW));
      return {
        minW: Math.max(minCol, Math.min(targetW, Math.ceil(headerW + 12))),
        targetW,
        grow: 0,
        isShort: true,
      };
    }

    const targetW = Math.max(longMin, Math.min(colCap, Math.ceil(naturalW)));
    const minW = Math.min(targetW, Math.max(longMin, Math.ceil(Math.min(headerW, shortLimit))));
    // Weight extra-width distribution by how much content still needs room beyond targetW.
    const overflowDemand = Math.max(0, naturalW - targetW);
    const grow = overflowDemand > 0 ? overflowDemand : 0;
    return { minW, targetW, grow, isShort: false };
  });

  const avail = availableWidth > 0 ? Math.floor(availableWidth) : 0;
  const totalTarget = metrics.reduce((acc, m) => acc + m.targetW, 0);
  const totalMin = metrics.reduce((acc, m) => acc + m.minW, 0);

  // Case 1: Available width unknown yet — use natural compact targets.
  if (avail <= 0) {
    const columnWidths = metrics.map((m) => m.targetW);
    return { columnWidths, tableWidth: totalTarget, overflows: false };
  }

  // Case 2: All columns comfortably fit within available width.
  if (totalTarget <= avail) {
    const extra = avail - totalTarget;
    const totalGrow = metrics.reduce((acc, m) => acc + m.grow, 0);
    const nonShortTarget = metrics.reduce((acc, m) => acc + (m.isShort ? 0 : m.targetW), 0);
    const columnWidths = metrics.map((m, idx) => {
      if (extra <= 0) return m.targetW;
      if (totalGrow > 0) {
        // Give extra space exclusively to columns that still have unexpanded text.
        return m.targetW + Math.floor((extra * m.grow) / totalGrow);
      }
      if (nonShortTarget > 0) {
        return m.isShort ? m.targetW : m.targetW + Math.floor((extra * m.targetW) / nonShortTarget);
      }
      // Every column is short: keep leading columns compact (at most +32px breathing room)
      // and let the trailing column absorb remaining width so left labels stay tight.
      if (idx < metrics.length - 1) {
        const share = Math.floor((extra * m.targetW) / Math.max(1, totalTarget));
        return m.targetW + Math.min(32, share);
      }
      return m.targetW;
    });
    const sum = columnWidths.reduce((a, b) => a + b, 0);
    if (sum < avail && columnWidths.length > 0) {
      let targetIdx = columnWidths.length - 1;
      if (totalGrow > 0) {
        let bestGrow = -1;
        for (let i = 0; i < metrics.length; i++) {
          if (metrics[i]!.grow > bestGrow) {
            bestGrow = metrics[i]!.grow;
            targetIdx = i;
          }
        }
      }
      columnWidths[targetIdx] = columnWidths[targetIdx]! + (avail - sum);
    }
    return {
      columnWidths,
      tableWidth: columnWidths.reduce((a, b) => a + b, 0),
      overflows: false,
    };
  }

  // Case 3: Targets exceed available width, but shrinking flexible columns lets the whole table fit without scrolling.
  if (totalMin <= avail) {
    const shrinkableTotal = metrics.reduce((acc, m) => acc + (m.targetW - m.minW), 0);
    const needShrink = totalTarget - avail;
    const columnWidths = metrics.map((m) => {
      const slack = m.targetW - m.minW;
      if (slack <= 0 || shrinkableTotal <= 0) return m.targetW;
      const cut = Math.min(slack, Math.ceil((needShrink * slack) / shrinkableTotal));
      return Math.max(m.minW, m.targetW - cut);
    });
    const sum = columnWidths.reduce((a, b) => a + b, 0);
    if (sum !== avail && columnWidths.length > 0) {
      let adjustIdx = columnWidths.length - 1;
      let widest = -1;
      for (let i = 0; i < columnWidths.length; i++) {
        if (columnWidths[i]! > widest) {
          widest = columnWidths[i]!;
          adjustIdx = i;
        }
      }
      columnWidths[adjustIdx] = Math.max(metrics[adjustIdx]!.minW, columnWidths[adjustIdx]! + (avail - sum));
    }
    const finalWidth = columnWidths.reduce((a, b) => a + b, 0);
    return {
      columnWidths,
      tableWidth: finalWidth,
      overflows: finalWidth > avail + 1,
    };
  }

  // Case 4: Truly wide multi-column table — each column keeps its compact bounded width and scrolls horizontally.
  const columnWidths = metrics.map((m) => m.targetW);
  const tableWidth = columnWidths.reduce((a, b) => a + b, 0);
  return {
    columnWidths,
    tableWidth,
    overflows: tableWidth > avail + 1,
  };
}
