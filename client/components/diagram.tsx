import type { PluginTheme } from "@getpaseo/plugin";
import { Icon } from "@getpaseo/plugin/client/react-native";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  useWindowDimensions,
  View,
} from "react-native";
import { parseFlowchart, type Flowchart, type NodeShape } from "../../shared/diagram/flowchart";
import {
  EDGE_LABEL_FONT,
  fitScale,
  layoutFlowchart,
  layoutSequence,
  type FlowLayout,
  type LaidOutEdge,
  type LaidOutNode,
} from "../../shared/diagram/layout";
import { parseSequence, type SeqEvent, type SequenceDiagram } from "../../shared/diagram/sequence";
import { fitBothScale, fitRowZoom, zoomIn, zoomOut, type Size } from "../../shared/diagram/zoom";
import { detailFor, parseDetails, type DiagramDetail } from "../../shared/logic/explain-logic";
import { wheelFactor, zoomAt, type LightboxView } from "../../shared/logic/lightbox";
import { isNode, text, type Props } from "../../shared/logic/values";
import { useFontScale } from "../font-scale";
import { HorizontalScroll } from "../hscroll";
import { MarkdownText } from "../markdown";
import { RenderNode } from "../node-renderer";
import { useUiRuntime } from "../runtime";
import { Text } from "../ui-text";
import { attachPanZoomSurface, listenEscapeKey } from "../web";

const ARROW = 4;
const MIN_MEASURABLE = 120;

type ParsedDiagram =
  | { kind: "flow"; layout: FlowLayout; skipped: Flowchart["skipped"] }
  | { kind: "sequence"; diagram: SequenceDiagram; size: Size }
  | { kind: "unsupported" };

type DrawableDiagram = Exclude<ParsedDiagram, { kind: "unsupported" }>;

function parseDiagram(source: string): ParsedDiagram {
  const flow = parseFlowchart(source);
  if (flow && flow.nodes.length > 0) {
    return { kind: "flow", layout: layoutFlowchart(flow), skipped: flow.skipped };
  }
  const sequence = parseSequence(source);
  if (sequence && sequence.participants.length > 0) {
    const box = layoutSequence(sequence.participants, sequence.events.length);
    return { kind: "sequence", diagram: sequence, size: { width: box.width, height: box.height } };
  }
  return { kind: "unsupported" };
}

function naturalSize(parsed: DrawableDiagram): Size {
  return parsed.kind === "flow"
    ? { width: parsed.layout.width, height: parsed.layout.height }
    : parsed.size;
}

export function Diagram({ props }: { props: Props }) {
  const { theme, compact } = useUiRuntime();
  const fontScale = useFontScale();
  const source = text(props.mermaid);
  const details = useMemo(() => parseDetails(props.details) ?? [], [props.details]);
  const parsed = useMemo(() => parseDiagram(source), [source]);
  const [selectedDetail, setSelectedDetail] = useState<DiagramDetail | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [popped, setPopped] = useState(false);
  const [available, setAvailable] = useState(0);
  const [zoom, setZoom] = useState(1);

  if (parsed.kind === "unsupported") {
    return (
      <View
        style={{
          borderRadius: 8,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface2,
          padding: 10,
        }}
      >
        <Text selectable style={{ color: theme.colors.foreground, fontFamily: "monospace", fontSize: 12 }}>
          {source}
        </Text>
      </View>
    );
  }

  const natural = naturalSize(parsed);
  const fittedBase = available > MIN_MEASURABLE ? fitScale(available, natural.width) : 1;
  // Let user font scale gently enlarge inline diagrams too without overflowing node boxes.
  const baseScale = Math.min(1.4, Math.max(fittedBase, Math.min(1.2, fontScale * 0.85)));
  const fitZoom = fitRowZoom(baseScale, natural.width, available);
  const scale = baseScale * zoom;
  const box = {
    width: Math.max(1, Math.ceil(natural.width * scale)),
    height: Math.max(1, Math.ceil(natural.height * scale)),
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w >= MIN_MEASURABLE && w !== available) setAvailable(w);
  };

  const toolBtnStyle = {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: theme.colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 4,
  };

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", flexWrap: "wrap", gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="缩小" onPress={() => setZoom(zoomOut)} style={toolBtnStyle}>
          <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>−</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="恢复默认比例"
          onPress={() => setZoom(1)}
          style={toolBtnStyle}
        >
          <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5, fontFamily: "monospace" }}>
            {Math.round(scale * 100)}%
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="放大" onPress={() => setZoom(zoomIn)} style={toolBtnStyle}>
          <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>+</Text>
        </Pressable>
        {fitZoom < 0.99 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="适配当前宽度"
            onPress={() => setZoom(fitZoom)}
            style={toolBtnStyle}
          >
            <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5 }}>适配宽度</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowCode((s) => !s)}
          style={toolBtnStyle}
        >
          <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5 }}>
            {showCode ? "图形" : "Mermaid"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="全屏查看流程图"
          onPress={() => setPopped(true)}
          style={toolBtnStyle}
        >
          <Icon name="Maximize2" size={12} color={theme.colors.foregroundMuted} />
          <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5 }}>全屏</Text>
        </Pressable>
      </View>

      <View onLayout={onLayout} style={{ alignSelf: "stretch", height: 0 }} />

      {showCode ? (
        <View
          style={{
            borderRadius: 8,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface2,
            padding: 10,
          }}
        >
          <Text selectable style={{ color: theme.colors.foreground, fontFamily: "monospace", fontSize: 12 }}>
            {source}
          </Text>
        </View>
      ) : (
        <HorizontalScroll>
          <View style={[box, { padding: 4 }]}>
            <View
              style={{
                width: natural.width,
                height: natural.height,
                transform: [{ scale }],
                transformOrigin: "top left",
              }}
            >
              <Drawing
                parsed={parsed}
                theme={theme}
                details={details}
                selectedKey={selectedDetail?.key ?? null}
                onSelectDetail={(detail) =>
                  setSelectedDetail((prev) => (prev?.key === detail.key ? null : detail))
                }
              />
            </View>
          </View>
        </HorizontalScroll>
      )}

      {selectedDetail !== null ? (
        <DetailPanel
          detail={selectedDetail}
          theme={theme}
          compact={compact}
          onClose={() => setSelectedDetail(null)}
        />
      ) : null}

      {popped ? (
        <DiagramFullscreenModal
          parsed={parsed}
          natural={natural}
          theme={theme}
          compact={compact}
          details={details}
          selectedDetail={selectedDetail}
          onSelectDetail={(detail) =>
            setSelectedDetail((prev) => (prev?.key === detail.key ? null : detail))
          }
          onClearDetail={() => setSelectedDetail(null)}
          onClose={() => setPopped(false)}
        />
      ) : null}
    </View>
  );
}

function DetailPanel({
  detail,
  theme,
  compact,
  onClose,
}: {
  detail: DiagramDetail;
  theme: PluginTheme;
  compact: boolean;
  onClose(): void;
}) {
  return (
    <View
      style={{
        borderRadius: 8,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface2,
        padding: 10,
        gap: 6,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "600" }}>
          {detail.key}
        </Text>
        <Pressable onPress={onClose}>
          <Icon name="X" size={13} color={theme.colors.foregroundMuted} />
        </Pressable>
      </View>
      {detail.parts.map((part, idx) =>
        typeof part === "string" ? (
          <MarkdownText key={idx} text={part} theme={theme} compact={compact} />
        ) : isNode(part) ? (
          <RenderNode key={idx} node={part} />
        ) : null,
      )}
    </View>
  );
}

/**
 * Fullscreen pan-and-zoom viewer for Mermaid diagrams. Fits the entire diagram inside
 * the viewport on open (using fitBothScale), and lets the user wheel-zoom, drag-pan,
 * reset to fit, or jump to 100% actual size.
 */
function DiagramFullscreenModal({
  parsed,
  natural,
  theme,
  compact,
  details,
  selectedDetail,
  onSelectDetail,
  onClearDetail,
  onClose,
}: {
  parsed: DrawableDiagram;
  natural: Size;
  theme: PluginTheme;
  compact: boolean;
  details: readonly DiagramDetail[];
  selectedDetail: DiagramDetail | null;
  onSelectDetail(detail: DiagramDetail): void;
  onClearDetail(): void;
  onClose(): void;
}) {
  const web = Platform.OS === "web";
  const viewport = useWindowDimensions();
  const [stage, setStage] = useState<Size | null>(null);
  const [view, setView] = useState<LightboxView | null>(null);
  const stageRef = useRef<View | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const movedRef = useRef(false);

  useEffect(() => listenEscapeKey(onClose), [onClose]);

  const panelWidth = Math.max(320, Math.floor(viewport.width * 0.95));
  const panelHeight = Math.max(300, Math.floor(viewport.height * 0.92));
  const stageSize: Size = stage ?? {
    width: Math.max(240, panelWidth - 24),
    height: Math.max(200, panelHeight - 108),
  };

  // Fit the full diagram cleanly inside the fullscreen stage, capped at 2.2x for small diagrams.
  const fit = Math.min(2.2, Math.max(0.2, fitBothScale(natural, stageSize, 32)));
  const current: LightboxView = view ?? { zoom: fit, x: 0, y: 0 };
  const shown = {
    width: natural.width * current.zoom,
    height: natural.height * current.zoom,
  };

  const latest = useRef({ current, fit });
  useLayoutEffect(() => {
    latest.current = { current, fit };
  });

  useEffect(() => {
    if (!web || !stageRef.current) return;
    return attachPanZoomSurface(stageRef.current, {
      onWheel(e) {
        const { current: now, fit: f } = latest.current;
        const point = {
          x: e.clientX - e.rect.left - e.rect.width / 2,
          y: e.clientY - e.rect.top - e.rect.height / 2,
        };
        const minZoom = Math.min(f, 0.25);
        const factor = wheelFactor(e.deltaY, e.ctrlKey, e.deltaMode);
        const next = zoomAt(now, factor, point, minZoom);
        if (next === null) {
          setView(null);
        } else {
          setView({
            zoom: Math.min(4, Math.max(minZoom, next.zoom)),
            x: next.x,
            y: next.y,
          });
        }
      },
      onDragStart() {
        movedRef.current = false;
        dragOriginRef.current = {
          x: latest.current.current.x,
          y: latest.current.current.y,
        };
      },
      onDragMove(dx, dy) {
        movedRef.current = true;
        const { current: now } = latest.current;
        setView({
          zoom: now.zoom,
          x: dragOriginRef.current.x + dx,
          y: dragOriginRef.current.y + dy,
        });
      },
      onDragEnd(moved) {
        movedRef.current = moved;
      },
    });
  }, [web]);

  const stepZoom = (factor: number) => {
    const nextZoom = Math.min(4, Math.max(Math.min(fit, 0.25), current.zoom * factor));
    setView({ zoom: nextZoom, x: current.x, y: current.y });
  };

  const toolBtnStyle = {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: theme.colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
  } as const;

  const drawingNode = (
    <View
      style={{
        width: natural.width,
        height: natural.height,
        transform: [{ scale: current.zoom }],
        transformOrigin: "top left",
      }}
    >
      <Drawing
        parsed={parsed}
        theme={theme}
        details={details}
        selectedKey={selectedDetail?.key ?? null}
        onSelectDetail={(detail) => {
          if (!movedRef.current) onSelectDetail(detail);
        }}
      />
    </View>
  );

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose} statusBarTranslucent>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0, 0, 0, 0.62)",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="关闭全屏流程图"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={{
            width: panelWidth,
            height: panelHeight,
            borderRadius: 14,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface0,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
              paddingHorizontal: 16,
              paddingVertical: 11,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: theme.colors.border,
              backgroundColor: theme.colors.surface1,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Icon name="Workflow" size={16} color={theme.colors.accent} />
              <Text unscaled style={{ color: theme.colors.foreground, fontSize: 14, fontWeight: "600" }}>
                Diagram
              </Text>
              <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5, fontFamily: "monospace" }}>
                {Math.round(natural.width)} × {Math.round(natural.height)}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
              <Pressable accessibilityRole="button" onPress={() => stepZoom(0.8)} style={toolBtnStyle}>
                <Text unscaled style={{ color: theme.colors.foreground, fontSize: 12.5 }}>−</Text>
              </Pressable>
              <View style={toolBtnStyle}>
                <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5, fontFamily: "monospace" }}>
                  {Math.round(current.zoom * 100)}%
                </Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => stepZoom(1.25)} style={toolBtnStyle}>
                <Text unscaled style={{ color: theme.colors.foreground, fontSize: 12.5 }}>+</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setView(null)}
                style={toolBtnStyle}
              >
                <Text unscaled style={{ color: theme.colors.foreground, fontSize: 11.5 }}>适配全图</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setView({ zoom: 1, x: 0, y: 0 })}
                style={toolBtnStyle}
              >
                <Text unscaled style={{ color: theme.colors.foreground, fontSize: 11.5 }}>100%</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="关闭"
                onPress={onClose}
                style={toolBtnStyle}
              >
                <Icon name="X" size={14} color={theme.colors.foreground} />
              </Pressable>
            </View>
          </View>

          {web ? (
            <View
              ref={stageRef}
              onLayout={(e) => {
                const w = Math.round(e.nativeEvent.layout.width);
                const h = Math.round(e.nativeEvent.layout.height);
                if (w > 0 && h > 0) setStage({ width: w, height: h });
              }}
              style={{
                flex: 1,
                overflow: "hidden",
                backgroundColor: theme.colors.surface0,
                cursor: "grab",
              } as never}
            >
              <View
                style={{
                  position: "absolute",
                  left: (stageSize.width - shown.width) / 2 + current.x,
                  top: (stageSize.height - shown.height) / 2 + current.y,
                  width: shown.width,
                  height: shown.height,
                }}
              >
                {drawingNode}
              </View>
            </View>
          ) : (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
              <ScrollView horizontal>
                <View style={{ width: shown.width, height: shown.height }}>{drawingNode}</View>
              </ScrollView>
            </ScrollView>
          )}

          {selectedDetail !== null ? (
            <View
              style={{
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.colors.border,
                backgroundColor: theme.colors.surface1,
              }}
            >
              <DetailPanel
                detail={selectedDetail}
                theme={theme}
                compact={compact}
                onClose={onClearDetail}
              />
            </View>
          ) : null}

          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 7,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: theme.colors.border,
              backgroundColor: theme.colors.surface1,
              alignItems: "center",
            }}
          >
            <Text unscaled style={{ color: theme.colors.foregroundMuted, fontSize: 11.5 }}>
              {web
                ? "滚轮缩放 · 左键拖拽平移 · 点击「适配全图」还原 · Esc 关闭"
                : "双指或工具栏缩放 · 滑动浏览完整流程图"}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Drawing({
  parsed,
  theme,
  details,
  selectedKey,
  onSelectDetail,
}: {
  parsed: DrawableDiagram;
  theme: PluginTheme;
  details: readonly DiagramDetail[];
  selectedKey: string | null;
  onSelectDetail(detail: DiagramDetail): void;
}) {
  if (parsed.kind === "flow") {
    return (
      <View style={{ width: parsed.layout.width, height: parsed.layout.height, paddingBottom: 4 }}>
        {parsed.layout.edges.map((edge, index) => (
          <EdgeView key={index} edge={edge} theme={theme} />
        ))}
        {parsed.layout.nodes.map((node) => {
          const detail = detailFor(details, node.id, node.label);
          return (
            <NodeView
              key={node.id}
              node={node}
              theme={theme}
              hasDetail={detail !== null}
              selected={detail !== null && selectedKey === detail.key}
              onPress={() => {
                if (detail) onSelectDetail(detail);
              }}
            />
          );
        })}
      </View>
    );
  }
  return <SequenceView diagram={parsed.diagram} size={parsed.size} theme={theme} />;
}

function radiusFor(shape: NodeShape, node: LaidOutNode): number {
  if (shape === "circle") return node.width / 2;
  if (shape === "stadium") return node.height / 2;
  if (shape === "round") return 12;
  return 6;
}

function NodeView({
  node,
  theme,
  hasDetail,
  selected,
  onPress,
}: {
  node: LaidOutNode;
  theme: PluginTheme;
  hasDetail: boolean;
  selected: boolean;
  onPress(): void;
}) {
  const borderColor = selected
    ? theme.colors.accent
    : hasDetail
      ? theme.colors.accent
      : theme.colors.border;

  const content = (
    <View
      style={{
        position: "absolute",
        left: node.x,
        top: node.y,
        width: node.width,
        height: node.height,
        borderRadius: radiusFor(node.shape, node),
        borderWidth: selected || hasDetail ? 1.5 : 1,
        borderColor,
        backgroundColor: theme.colors.surface2,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 10,
      }}
    >
      <RNText
        style={{
          color: theme.colors.foreground,
          fontSize: 12.5,
          lineHeight: 17,
          fontWeight: hasDetail ? "600" : "400",
          textAlign: "center",
        }}
      >
        {node.label}
      </RNText>
    </View>
  );

  return hasDetail ? (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    content
  );
}

function EdgeView({ edge, theme }: { edge: LaidOutEdge; theme: PluginTheme }) {
  const color = theme.colors.foregroundMuted;
  return (
    <>
      {edge.segments.map((seg, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: seg.x,
            top: seg.y,
            width: seg.width,
            height: seg.height,
            backgroundColor: color,
          }}
        />
      ))}
      {edge.arrowAt ? (
        <View
          style={{
            position: "absolute",
            left: edge.arrowAt.x - ARROW,
            top: edge.arrowAt.y - ARROW,
            width: ARROW * 2,
            height: ARROW * 2,
            borderRadius: ARROW,
            backgroundColor: color,
          }}
        />
      ) : null}
      {edge.label && edge.labelAt ? (
        <View
          style={{
            position: "absolute",
            left: edge.labelAt.x - edge.labelAt.width / 2,
            top: edge.labelAt.y - edge.labelAt.height / 2,
            width: edge.labelAt.width,
            height: edge.labelAt.height,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <RNText
            numberOfLines={1}
            style={{
              color: theme.colors.foregroundMuted,
              backgroundColor: theme.colors.surface1,
              fontSize: EDGE_LABEL_FONT,
              paddingHorizontal: 4,
            }}
          >
            {edge.label}
          </RNText>
        </View>
      ) : null}
    </>
  );
}

function SequenceView({
  diagram,
  size,
  theme,
}: {
  diagram: SequenceDiagram;
  size: Size;
  theme: PluginTheme;
}) {
  const box = layoutSequence(diagram.participants, diagram.events.length);
  const centerById = new Map(box.columns.map((col) => [col.id, col.centerX]));

  return (
    <View style={{ width: size.width, height: size.height }}>
      {box.columns.map((col) => (
        <React.Fragment key={col.id}>
          <View
            style={{
              position: "absolute",
              left: col.centerX - 1,
              top: box.headerHeight,
              width: 1.5,
              height: size.height - box.headerHeight,
              backgroundColor: theme.colors.border,
            }}
          />
          <View
            style={{
              position: "absolute",
              left: col.centerX - col.width / 2,
              top: 4,
              width: col.width,
              height: box.headerHeight - 8,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface2,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 6,
            }}
          >
            <RNText numberOfLines={1} style={{ color: theme.colors.foreground, fontSize: 12.5, fontWeight: "600" }}>
              {col.label}
            </RNText>
          </View>
        </React.Fragment>
      ))}
      {diagram.events.map((ev: SeqEvent, idx: number) => {
        const row = box.rows[idx];
        const y = (row?.y ?? box.headerHeight) + 20;
        if (ev.kind === "note") {
          const firstId = ev.over[0] ?? "";
          const cx = centerById.get(firstId) ?? 60;
          return (
            <View
              key={idx}
              style={{
                position: "absolute",
                left: Math.max(0, cx - 64),
                top: y - 12,
                width: 128,
                padding: 4,
                borderRadius: 4,
                backgroundColor: theme.colors.surface2,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: theme.colors.border,
              }}
            >
              <RNText style={{ color: theme.colors.foregroundMuted, fontSize: 11.5, textAlign: "center" }}>
                {ev.text}
              </RNText>
            </View>
          );
        }
        const x1 = centerById.get(ev.from) ?? 0;
        const x2 = centerById.get(ev.to) ?? 0;
        const left = Math.min(x1, x2);
        const width = Math.max(20, Math.abs(x2 - x1));
        return (
          <View key={idx} style={{ position: "absolute", left, top: y - 14, width }}>
            <RNText
              numberOfLines={1}
              style={{ color: theme.colors.foreground, fontSize: 11.5, textAlign: "center", marginBottom: 2 }}
            >
              {ev.text}
            </RNText>
            <View style={{ height: 1.5, backgroundColor: theme.colors.accent }} />
          </View>
        );
      })}
    </View>
  );
}
