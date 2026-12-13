import { Icon } from "@getpaseo/plugin/client/react-native";
import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useUiRuntime } from "./runtime";
import { Text } from "./ui-text";
import { attachHorizontalScroll, type HorizontalScrollHandle, type HorizontalScrollMetrics } from "./web";

const INITIAL_METRICS: HorizontalScrollMetrics = {
  hasOverflow: false,
  canLeft: false,
  canRight: false,
  scrollLeft: 0,
  scrollWidth: 0,
  clientWidth: 0,
};

/**
 * Horizontal scroll container that fixes macOS overlay-scrollbar invisibility on web/desktop:
 * - Forces a permanently visible, draggable horizontal scrollbar via CSS whenever content overflows.
 * - Supports Shift+wheel horizontal scrolling.
 * - Renders compact left/right scroll controls and a clickable position indicator when overflowing.
 */
export function HorizontalScroll({
  children,
  style,
  contentContainerStyle,
  showControls = true,
  fillWidth = false,
  onScrollX,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  showControls?: boolean;
  fillWidth?: boolean;
  onScrollX?: (scrollX: number) => void;
}) {
  const { theme } = useUiRuntime();
  const scrollRef = useRef<ScrollView | null>(null);
  const handleRef = useRef<HorizontalScrollHandle | null>(null);
  const [metrics, setMetrics] = useState<HorizontalScrollMetrics>(INITIAL_METRICS);

  useEffect(() => {
    const handle = attachHorizontalScroll(scrollRef.current, theme, setMetrics);
    handleRef.current = handle;
    return () => {
      handle.dispose();
      handleRef.current = null;
    };
  }, [theme]);

  const step = Math.max(180, Math.round((metrics.clientWidth || 360) * 0.65));
  const maxScroll = Math.max(1, metrics.scrollWidth - metrics.clientWidth);
  const progressPct = Math.round(Math.min(1, Math.max(0, metrics.scrollLeft / maxScroll)) * 100);

  return (
    <View style={[{ gap: 4 }, style]}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator
        scrollEventThrottle={32}
        onScroll={onScrollX ? (e) => onScrollX(e.nativeEvent.contentOffset.x) : undefined}
        contentContainerStyle={[
          fillWidth ? { flexGrow: 1 } : undefined,
          Platform.OS === "web" && metrics.hasOverflow ? { paddingBottom: 4 } : undefined,
          contentContainerStyle,
        ]}
      >
        {children}
      </ScrollView>
      {showControls && metrics.hasOverflow ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 6,
          }}
        >
          <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 10.5 }}>
            Shift+滚轮可横向滚动 · {progressPct}%
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="向左滚动"
            disabled={!metrics.canLeft}
            onPress={() => handleRef.current?.scrollBy(-step)}
            style={{
              width: 24,
              height: 20,
              borderRadius: 5,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface2,
              alignItems: "center",
              justifyContent: "center",
              opacity: metrics.canLeft ? 1 : 0.38,
            }}
          >
            <Icon name="ChevronLeft" size={13} color={theme.colors.foreground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="向右滚动"
            disabled={!metrics.canRight}
            onPress={() => handleRef.current?.scrollBy(step)}
            style={{
              width: 24,
              height: 20,
              borderRadius: 5,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface2,
              alignItems: "center",
              justifyContent: "center",
              opacity: metrics.canRight ? 1 : 0.38,
            }}
          >
            <Icon name="ChevronRight" size={13} color={theme.colors.foreground} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
