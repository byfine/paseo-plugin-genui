import React from "react";
import { StyleSheet, Text as RNText, type StyleProp, type TextProps, type TextStyle } from "react-native";
import { scaleSize } from "../shared/logic/ui-prefs";
import { useFontScale } from "./font-scale";

export interface ScaledTextProps extends TextProps {
  /** Skip fontScale multiplication for fixed-chrome labels. */
  unscaled?: boolean;
}

function applyScale(style: StyleProp<TextStyle>, scale: number): StyleProp<TextStyle> {
  if (scale === 1 || !style) return style;
  const flat = StyleSheet.flatten(style);
  if (!flat) return style;
  const hasFont = typeof flat.fontSize === "number";
  const hasLine = typeof flat.lineHeight === "number";
  if (!hasFont && !hasLine) return style;
  const next: TextStyle = { ...flat };
  if (hasFont) next.fontSize = scaleSize(flat.fontSize!, scale);
  if (hasLine) next.lineHeight = scaleSize(flat.lineHeight!, scale);
  return next;
}

/**
 * Drop-in Text replacement that respects the user's Gen-UI font scale across all
 * components. Nested Text elements without an explicit fontSize inherit from their
 * parent cleanly without double-scaling.
 */
export function Text({ style, unscaled = false, ...rest }: ScaledTextProps) {
  const scale = useFontScale();
  const resolved = unscaled ? style : applyScale(style, scale);
  return <RNText {...rest} style={resolved} />;
}
