import type { PluginTheme } from "@getpaseo/plugin";
import { Platform } from "react-native";

interface WebStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface WebIframeElement {
  title: string;
  srcdoc: string;
  referrerPolicy: string;
  readonly contentWindow: unknown;
  readonly style: {
    width: string;
    height: string;
    border: string;
    display: string;
    borderRadius: string;
    backgroundColor: string;
  };
  setAttribute(name: string, value: string): void;
  remove(): void;
}

interface WebContainerElement {
  innerHTML: string;
  appendChild(child: WebIframeElement): void;
}

interface WebMessageEvent {
  readonly source: unknown;
  readonly data: unknown;
}

interface WebStyleElement {
  id: string;
  textContent: string;
}

interface WebHeadElement {
  appendChild(child: WebStyleElement): void;
}

interface WebDomNode {
  readonly scrollLeft: number;
  scrollLeftWrite?: number;
  readonly scrollWidth: number;
  readonly clientWidth: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly firstElementChild?: WebDomNode | null;
  readonly style?: Record<string, string>;
  setAttribute?(name: string, value: string): void;
  removeAttribute?(name: string): void;
  scrollBy?(options: { left: number; behavior?: "smooth" | "auto" }): void;
  getBoundingClientRect?(): { left: number; top: number; width: number; height: number };
  addEventListener?(type: string, listener: (event: never) => void, options?: { passive?: boolean }): void;
  removeEventListener?(type: string, listener: (event: never) => void): void;
}

interface WebResizeObserver {
  observe(target: WebDomNode): void;
  disconnect(): void;
}

interface WebGlobal {
  readonly localStorage?: WebStorage;
  readonly document?: {
    readonly head?: WebHeadElement;
    getElementById?(id: string): WebStyleElement | null;
    createElement(tag: "iframe"): WebIframeElement;
    createElement(tag: "style"): WebStyleElement;
  };
  readonly window?: {
    addEventListener(type: string, listener: (event: never) => void): void;
    removeEventListener(type: string, listener: (event: never) => void): void;
    readonly location?: { readonly pathname: string };
    readonly history?: { pushState(state: null, unused: string, url: string): void };
    dispatchEvent?(event: unknown): boolean;
  };
  readonly ResizeObserver?: new (cb: () => void) => WebResizeObserver;
  readonly PopStateEvent?: new (type: "popstate") => unknown;
}

const memoryStore = new Map<string, string>();

function getWeb(): WebGlobal | null {
  if (Platform.OS !== "web") return null;
  return globalThis as unknown as WebGlobal;
}

export function readStorage(key: string): string | null {
  const web = getWeb();
  if (web?.localStorage) {
    try {
      return web.localStorage.getItem(key);
    } catch {
      // Fall back to memory store
    }
  }
  return memoryStore.get(key) ?? null;
}

export function writeStorage(key: string, value: string): void {
  memoryStore.set(key, value);
  const web = getWeb();
  if (web?.localStorage) {
    try {
      web.localStorage.setItem(key, value);
    } catch {
      // Ignore quota errors
    }
  }
}

export function canRenderWebIframe(): boolean {
  const web = getWeb();
  return Platform.OS === "web" && Boolean(web?.document && web?.window);
}

const CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:";

const BASE_STYLES = `*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent}
html{color:var(--foreground);font-family:ui-sans-serif,system-ui,sans-serif;font-size:14px;line-height:1.5}
code,kbd,pre,samp{font-family:ui-monospace,monospace}
img,video,canvas{max-width:100%}
button,input,select,textarea{font:inherit;color:inherit;margin:0}
button{cursor:pointer;padding:6px 12px;border:1px solid var(--border);border-radius:8px;background:var(--background);line-height:1.25}
input,select,textarea{padding:6px 10px;border:1px solid var(--border);border-radius:8px;background:var(--background)}`;

const BOOTSTRAP = `(function(){
var host=window.parent,last=-1;
function post(m){m.source="genui-app";host.postMessage(m,"*");}
function measure(){
var b=document.body,h=Math.ceil(Math.max(document.documentElement.getBoundingClientRect().height,b?b.scrollHeight:0));
if(h!==last){last=h;post({type:"height",height:h});}
}
var ro=new ResizeObserver(measure);
ro.observe(document.documentElement);
document.addEventListener("DOMContentLoaded",function(){if(document.body)ro.observe(document.body);measure();});
addEventListener("load",measure);
addEventListener("error",function(e){post({type:"error",message:String(e.message||"Script error")});});
})();`;

function buildSrcdoc(html: string, theme: PluginTheme): string {
  const c = theme.colors;
  const vars = [
    `--background:${c.surface0}`,
    `--card:${c.surface1}`,
    `--muted:${c.surface2}`,
    `--border:${c.border}`,
    `--foreground:${c.foreground}`,
    `--muted-foreground:${c.foregroundMuted}`,
    `--subtle-foreground:${c.foregroundMuted}`,
    `--primary:${c.accent}`,
    `--primary-foreground:${c.accentForeground}`,
    `--accent:${c.accent}`,
    `--success:${c.statusSuccess}`,
    `--warning:${c.statusWarning}`,
    `--destructive:${c.statusDanger}`,
  ].join(";");
  const doctype = "<!doctype html>";
  const metaCsp = '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">';
  const metaVp = '<meta name="viewport" content="width=device-width,initial-scale=1">';
  const styleBase = "<style>" + BASE_STYLES + "</style>";
  const styleTheme = '<style id="genui-theme">:root{' + vars + "}</style>";
  const scriptBoot = "<script>" + BOOTSTRAP + "</script>";
  return [doctype, metaCsp, metaVp, styleBase, styleTheme, scriptBoot, html].join("\n");
}

export function mountSandboxedAppIframe(
  hostRef: unknown,
  options: {
    html: string;
    theme: PluginTheme;
    height: number;
    onHeight(height: number): void;
    onError(message: string): void;
  },
): () => void {
  const web = getWeb();
  if (!web?.document || !web.window || !hostRef || typeof hostRef !== "object") {
    return () => {};
  }
  const container = hostRef as WebContainerElement;
  if (typeof container.appendChild !== "function") return () => {};

  const iframe = web.document.createElement("iframe");
  iframe.title = "Interactive App";
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.referrerPolicy = "no-referrer";
  iframe.style.width = "100%";
  iframe.style.height = `${options.height}px`;
  iframe.style.border = "0";
  iframe.style.display = "block";
  iframe.style.borderRadius = "8px";
  iframe.style.backgroundColor = "transparent";
  iframe.srcdoc = buildSrcdoc(options.html, options.theme);

  container.innerHTML = "";
  container.appendChild(iframe);

  const onMessage = (event: WebMessageEvent) => {
    if (event.source !== iframe.contentWindow) return;
    if (typeof event.data !== "object" || event.data === null) return;
    const data = event.data as Record<string, unknown>;
    if (data.source !== "genui-app") return;
    if (data.type === "height" && typeof data.height === "number" && Number.isFinite(data.height)) {
      const clamped = Math.min(1400, Math.max(80, Math.ceil(data.height)));
      iframe.style.height = `${clamped}px`;
      options.onHeight(clamped);
    } else if (data.type === "error" && typeof data.message === "string") {
      options.onError(data.message.slice(0, 500));
    }
  };

  web.window.addEventListener("message", onMessage as (event: never) => void);
  return () => {
    web.window?.removeEventListener("message", onMessage as (event: never) => void);
    iframe.remove();
  };
}

/**
 * Opens an absolute file path in a file tab of the workspace on screen, the way the
 * host does for file links in chat. The plugin SDK has no call for it, so this goes
 * through the host's `?open=file:<base64url path>` route. Web and desktop only.
 */
export function openWorkspaceFile(path: string): boolean {
  const web = getWeb();
  const win = web?.window;
  if (!win?.location || !win.history || !win.dispatchEvent || !web?.PopStateEvent) return false;
  if (!path.startsWith("/")) return false;
  const match = /^\/h\/[^/]+\/workspace\/[^/]+/.exec(win.location.pathname);
  if (match === null) return false;
  const token = btoa(unescape(encodeURIComponent(path))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  win.history.pushState(null, "", `${match[0]}?open=${encodeURIComponent(`file:${token}`)}`);
  win.dispatchEvent(new web.PopStateEvent("popstate"));
  return true;
}

export function listenEscapeKey(onEscape: () => void): () => void {
  const web = getWeb();
  const win = web?.window;
  if (!win) return () => {};
  const onKeyDown = (event: { key?: string; preventDefault?: () => void }) => {
    if (event.key === "Escape") {
      event.preventDefault?.();
      onEscape();
    }
  };
  win.addEventListener("keydown", onKeyDown as (event: never) => void);
  return () => {
    win.removeEventListener("keydown", onKeyDown as (event: never) => void);
  };
}

const HSCROLL_STYLE_ID = "genui-hscroll-style";

export function ensureHorizontalScrollbarStyles(theme: PluginTheme): void {
  const web = getWeb();
  const doc = web?.document;
  if (!doc?.head) return;
  const track = theme.colors.surface2;
  const thumb = theme.colors.border;
  const thumbHover = theme.colors.foregroundMuted;
  const css = `
[data-genui-hscroll="1"] {
  overflow-x: auto !important;
  scrollbar-width: auto !important;
  scrollbar-color: ${thumbHover} ${track} !important;
}
[data-genui-hscroll="1"]::-webkit-scrollbar {
  height: 11px !important;
  display: block !important;
  -webkit-appearance: none !important;
}
[data-genui-hscroll="1"]::-webkit-scrollbar-track {
  background: ${track} !important;
  border-radius: 6px !important;
}
[data-genui-hscroll="1"]::-webkit-scrollbar-thumb {
  background-color: ${thumb} !important;
  border-radius: 6px !important;
  border: 2px solid ${track} !important;
  min-width: 40px !important;
}
[data-genui-hscroll="1"]::-webkit-scrollbar-thumb:hover {
  background-color: ${thumbHover} !important;
}
`;
  let styleEl = doc.getElementById?.(HSCROLL_STYLE_ID) ?? null;
  if (!styleEl) {
    styleEl = doc.createElement("style");
    styleEl.id = HSCROLL_STYLE_ID;
    doc.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== css) styleEl.textContent = css;
}

export interface HorizontalScrollMetrics {
  readonly hasOverflow: boolean;
  readonly canLeft: boolean;
  readonly canRight: boolean;
  readonly scrollLeft: number;
  readonly scrollWidth: number;
  readonly clientWidth: number;
}

export interface HorizontalScrollHandle {
  scrollBy(dx: number): void;
  scrollTo(x: number): void;
  dispose(): void;
}

function resolveScrollNode(hostRef: unknown): WebDomNode | null {
  if (!hostRef || typeof hostRef !== "object") return null;
  const candidate = hostRef as { getScrollableNode?: () => unknown } & WebDomNode;
  const unwrapped =
    typeof candidate.getScrollableNode === "function"
      ? (candidate.getScrollableNode() as WebDomNode | null)
      : candidate;
  if (!unwrapped || typeof unwrapped !== "object") return null;
  if (typeof unwrapped.addEventListener !== "function") return null;
  return unwrapped;
}

/**
 * Enhances a react-native-web horizontal ScrollView so its scrollbar stays permanently
 * visible and draggable on macOS (overriding overlay scrollbars), supports Shift+wheel
 * horizontal scrolling, and reports overflow metrics for arrow buttons.
 */
export function attachHorizontalScroll(
  hostRef: unknown,
  theme: PluginTheme,
  onMetrics: (metrics: HorizontalScrollMetrics) => void,
): HorizontalScrollHandle {
  const noop: HorizontalScrollHandle = { scrollBy: () => {}, scrollTo: () => {}, dispose: () => {} };
  const web = getWeb();
  const node = resolveScrollNode(hostRef);
  if (!web || !node) return noop;

  ensureHorizontalScrollbarStyles(theme);
  node.setAttribute?.("data-genui-hscroll", "1");

  const measure = () => {
    const scrollWidth = Math.round(node.scrollWidth ?? 0);
    const clientWidth = Math.round(node.clientWidth ?? 0);
    const scrollLeft = Math.round(node.scrollLeft ?? 0);
    const hasOverflow = scrollWidth - clientWidth > 2;
    onMetrics({
      hasOverflow,
      canLeft: hasOverflow && scrollLeft > 2,
      canRight: hasOverflow && scrollLeft + clientWidth < scrollWidth - 2,
      scrollLeft,
      scrollWidth,
      clientWidth,
    });
  };

  const onWheel = (event: {
    deltaX?: number;
    deltaY?: number;
    shiftKey?: boolean;
    preventDefault?: () => void;
  }) => {
    const scrollWidth = node.scrollWidth ?? 0;
    const clientWidth = node.clientWidth ?? 0;
    if (scrollWidth - clientWidth <= 2) return;
    const dy = event.deltaY ?? 0;
    const dx = event.deltaX ?? 0;
    if (event.shiftKey && Math.abs(dy) > Math.abs(dx) && dy !== 0) {
      event.preventDefault?.();
      (node as unknown as { scrollLeft: number }).scrollLeft = (node.scrollLeft ?? 0) + dy;
      measure();
    }
  };

  node.addEventListener?.("scroll", measure as (event: never) => void, { passive: true });
  node.addEventListener?.("wheel", onWheel as (event: never) => void, { passive: false });

  let ro: WebResizeObserver | null = null;
  if (web.ResizeObserver) {
    ro = new web.ResizeObserver(measure);
    ro.observe(node);
    if (node.firstElementChild) ro.observe(node.firstElementChild);
  }
  measure();

  return {
    scrollBy(dx: number) {
      if (typeof node.scrollBy === "function") {
        node.scrollBy({ left: dx, behavior: "smooth" });
      } else {
        (node as unknown as { scrollLeft: number }).scrollLeft = (node.scrollLeft ?? 0) + dx;
      }
    },
    scrollTo(x: number) {
      (node as unknown as { scrollLeft: number }).scrollLeft = x;
      measure();
    },
    dispose() {
      node.removeEventListener?.("scroll", measure as (event: never) => void);
      node.removeEventListener?.("wheel", onWheel as (event: never) => void);
      ro?.disconnect();
    },
  };
}

export interface PanZoomWheelEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly deltaY: number;
  readonly deltaMode: number;
  readonly ctrlKey: boolean;
  readonly rect: { left: number; top: number; width: number; height: number };
}

/**
 * Attaches mouse-wheel zoom and left-button drag panning to a web stage View ref.
 * No-op on native platforms.
 */
export function attachPanZoomSurface(
  hostRef: unknown,
  handlers: {
    onWheel(event: PanZoomWheelEvent): void;
    onDragStart(): void;
    onDragMove(dx: number, dy: number): void;
    onDragEnd(moved: boolean): void;
  },
): () => void {
  const web = getWeb();
  const node = resolveScrollNode(hostRef);
  if (!web || !node) return () => {};

  let drag: { px: number; py: number; moved: boolean } | null = null;

  const onWheel = (e: {
    clientX: number;
    clientY: number;
    deltaY: number;
    deltaMode: number;
    ctrlKey: boolean;
    preventDefault(): void;
  }) => {
    e.preventDefault();
    const rect = node.getBoundingClientRect?.() ?? { left: 0, top: 0, width: 0, height: 0 };
    handlers.onWheel({
      clientX: e.clientX,
      clientY: e.clientY,
      deltaY: e.deltaY,
      deltaMode: e.deltaMode,
      ctrlKey: e.ctrlKey,
      rect,
    });
  };

  const onDown = (e: { clientX: number; clientY: number; button: number }) => {
    if (e.button !== 0) return;
    drag = { px: e.clientX, py: e.clientY, moved: false };
    handlers.onDragStart();
  };

  const onMove = (e: { clientX: number; clientY: number }) => {
    if (!drag) return;
    const dx = e.clientX - drag.px;
    const dy = e.clientY - drag.py;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    handlers.onDragMove(dx, dy);
  };

  const onUp = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    handlers.onDragEnd(moved);
  };

  const noDrag = (e: { preventDefault(): void }) => e.preventDefault();

  node.addEventListener?.("wheel", onWheel as (event: never) => void, { passive: false });
  node.addEventListener?.("pointerdown", onDown as (event: never) => void);
  node.addEventListener?.("pointermove", onMove as (event: never) => void);
  node.addEventListener?.("pointerup", onUp as (event: never) => void);
  node.addEventListener?.("pointerleave", onUp as (event: never) => void);
  node.addEventListener?.("dragstart", noDrag as (event: never) => void);

  return () => {
    node.removeEventListener?.("wheel", onWheel as (event: never) => void);
    node.removeEventListener?.("pointerdown", onDown as (event: never) => void);
    node.removeEventListener?.("pointermove", onMove as (event: never) => void);
    node.removeEventListener?.("pointerup", onUp as (event: never) => void);
    node.removeEventListener?.("pointerleave", onUp as (event: never) => void);
    node.removeEventListener?.("dragstart", noDrag as (event: never) => void);
  };
}
