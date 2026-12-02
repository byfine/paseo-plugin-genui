import { useSyncExternalStore } from "react";
import { clampFontScale, FONT_SCALE_DEFAULT, stepFontScale } from "../shared/logic/ui-prefs";
import { readStorage, writeStorage } from "./web";

const STORAGE_KEY = "genui:fontScale";
const listeners = new Set<() => void>();

let currentScale: number | null = null;

function readInitial(): number {
  const raw = readStorage(STORAGE_KEY);
  if (raw === null) return FONT_SCALE_DEFAULT;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? clampFontScale(parsed) : FONT_SCALE_DEFAULT;
}

export function getFontScale(): number {
  if (currentScale === null) currentScale = readInitial();
  return currentScale;
}

export function setFontScale(next: number): void {
  const clamped = clampFontScale(next);
  if (currentScale === clamped) return;
  currentScale = clamped;
  writeStorage(STORAGE_KEY, String(clamped));
  for (const listener of listeners) listener();
}

export function nudgeFontScale(deltaSteps: number): void {
  setFontScale(stepFontScale(getFontScale(), deltaSteps));
}

export function resetFontScale(): void {
  setFontScale(FONT_SCALE_DEFAULT);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFontScale(): number {
  return useSyncExternalStore(subscribe, getFontScale, () => FONT_SCALE_DEFAULT);
}
