export const FONT_SCALE_MIN = 0.85;
export const FONT_SCALE_MAX = 1.75;
export const FONT_SCALE_STEP = 0.1;
export const FONT_SCALE_DEFAULT = 1.15;

export function clampFontScale(value: number): number {
  if (!Number.isFinite(value)) return FONT_SCALE_DEFAULT;
  const clamped = Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, value));
  return Math.round(clamped * 100) / 100;
}

export function stepFontScale(current: number, deltaSteps: number): number {
  return clampFontScale(current + deltaSteps * FONT_SCALE_STEP);
}

export function formatFontScale(scale: number): string {
  return `${Math.round(clampFontScale(scale) * 100)}%`;
}

export function scaleSize(value: number, scale: number): number {
  return Math.round(value * scale * 10) / 10;
}

/**
 * Formats one or more selected follow-up prompts into a single user reply.
 * A single selection is sent verbatim; multiple selections are sent as a numbered list.
 */
export function composeFollowUpSelection(prompts: readonly string[]): string {
  const cleaned = prompts.map((item) => item.trim()).filter((item) => item !== "");
  if (cleaned.length === 0) return "";
  if (cleaned.length === 1) return cleaned[0]!;
  return cleaned.map((item, idx) => `${idx + 1}. ${item}`).join("\n");
}

/**
 * Appends text onto an existing composer draft on a new line.
 * Trims trailing newlines on the current draft so each click adds a single newline separator.
 */
export function appendComposerLine(
  currentDraft: string | null | undefined,
  addition: string,
): string {
  const next = addition.trim();
  if (!next) return currentDraft ?? "";
  const rawBase = currentDraft ?? "";
  if (rawBase.trim() === "") return next;
  return `${rawBase.replace(/\r?\n+$/, "")}\n${next}`;
}
