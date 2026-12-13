import { useRpc, useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsInput,
  type SettingsInputHandle,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import React from "react";
import { Text, View } from "react-native";
import { pickStorageDirRpc, storageInfoRpc } from "../shared/rpc";
import { genuiSettings } from "../shared/settings";
import { formatFontScale } from "../shared/logic/ui-prefs";
import { setFontScale, useFontScale } from "./font-scale";

interface StorageInfo {
  readonly defaultDir: string;
  readonly effectiveDir: string;
  readonly configuredDir: string;
}

function isWindowsPath(p: string): boolean {
  return /^[A-Za-z]:[\\/]/.test(p) || p.startsWith("\\\\");
}

function validateStorageDirInput(raw: string, isWindowsHost: boolean): string | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  if (trimmed === "~" || trimmed.startsWith("~/") || trimmed.startsWith("~\\")) return null;
  if (isWindowsPath(trimmed)) return null;
  if (isWindowsHost && /^[\\/](?![\\/])/.test(trimmed)) {
    return "Include a drive letter on Windows (e.g. D:\\Temp\\paseo-genui-storage), or leave empty for default.";
  }
  if (!isWindowsHost && trimmed.startsWith("/")) return null;
  return "Enter an absolute folder path, or leave empty to use the default directory.";
}

const FONT_SCALE_OPTIONS = [
  { label: "小 (95%)", value: "0.95" },
  { label: "标准 (100%)", value: "1" },
  { label: "舒适 (115% · 默认)", value: "1.15" },
  { label: "偏大 (130%)", value: "1.3" },
  { label: "大号 (145%)", value: "1.45" },
  { label: "超大 (160%)", value: "1.6" },
] as const;

export function GenUiSettingsScreen({ theme }: PluginSurfaceProps) {
  const settings = useSettings(genuiSettings);
  const fontScale = useFontScale();
  const getStorageInfo = useRpc(storageInfoRpc);
  const pickStorageDir = useRpc(pickStorageDirRpc);
  const getStorageInfoRef = React.useRef(getStorageInfo);
  getStorageInfoRef.current = getStorageInfo;

  const storageInputRef = React.useRef<SettingsInputHandle>(null);
  const [folders, setFolders] = React.useState<string | null>(null);
  const [storageDraft, setStorageDraft] = React.useState<string | null>(null);
  const [storageInfo, setStorageInfo] = React.useState<StorageInfo | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [pickerError, setPickerError] = React.useState<string | null>(null);

  const refreshStorageInfo = React.useCallback(() => {
    void getStorageInfoRef.current({})
      .then((info) => setStorageInfo(info))
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    refreshStorageInfo();
  }, [refreshStorageInfo]);

  if (settings.status === "loading") {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>Loading settings…</Text>
      </View>
    );
  }

  if (settings.status !== "ready") {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ color: theme.colors.statusDanger, fontSize: 13 }}>{settings.error}</Text>
      </View>
    );
  }

  const { values, revision, save } = settings;
  const currentScaleStr = String(fontScale);
  const scaleOptions = FONT_SCALE_OPTIONS.some((o) => o.value === currentScaleStr)
    ? FONT_SCALE_OPTIONS
    : [...FONT_SCALE_OPTIONS, { label: `自定义 (${formatFontScale(fontScale)})`, value: currentScaleStr }];

  const isWindowsHost = storageInfo !== null ? isWindowsPath(storageInfo.defaultDir) : false;
  const activeStorageText = storageDraft ?? values.storageDir;
  const storageValidationError = validateStorageDirInput(activeStorageText, isWindowsHost);
  const storageError = pickerError ?? storageValidationError;
  const storageDirty = storageDraft !== null && storageDraft.trim() !== values.storageDir.trim();

  const saveStorageDir = async (nextDir: string) => {
    const trimmed = nextDir.trim();
    setPickerError(null);
    await save({ ...values, storageDir: trimmed }, revision);
    setStorageDraft(trimmed);
    refreshStorageInfo();
  };

  const handleBrowseStorageDir = async () => {
    setPicking(true);
    setPickerError(null);
    try {
      const initialDir = activeStorageText.trim() || storageInfo?.effectiveDir || undefined;
      const result = await pickStorageDir({ initialDir });
      if (result.ok) {
        storageInputRef.current?.replaceText(result.path);
        setStorageDraft(result.path);
        await saveStorageDir(result.path);
      } else if (!result.cancelled && result.error) {
        setPickerError(result.error);
      }
    } catch (cause) {
      setPickerError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPicking(false);
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <SettingsSection title="Display">
        <SettingsCard>
          <SettingsSelect
            label="Inline UI font size"
            hint="Scales text across all Generative UI cards, tables, logs, and diagrams. You can also adjust it anytime from the card toolbar."
            value={currentScaleStr}
            options={scaleOptions}
            onValueChange={(next) => {
              const parsed = Number(next);
              if (Number.isFinite(parsed)) setFontScale(parsed);
            }}
          />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Agent instructions">
        <SettingsCard>
          <SettingsSwitch
            label="Automatically teach new agents Generative UI"
            hint="Appends the 86-component ```ui and ```app reference to new agents' system prompt on creation."
            value={values.autoInstructions}
            onValueChange={(autoInstructions) => {
              void save({ ...values, autoInstructions }, revision);
            }}
          />
          <SettingsSwitch
            label="Ask agents to fix broken blocks"
            hint="When a reply has ```ui blocks that show as errors, send the agent one follow-up to rewrite them. The follow-up is a new turn, so the chat shows as unread again when it ends."
            value={values.autoRepair}
            onValueChange={(autoRepair) => {
              void save({ ...values, autoRepair }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Sidebar">
        <SettingsCard>
          <SettingsSwitch
            label="Show Gen-UI Gallery in the sidebar"
            hint="The gallery stays available as a workspace and Explorer panel when the sidebar item is hidden."
            value={values.sidebarItem}
            onValueChange={(sidebarItem) => {
              void save({ ...values, sidebarItem }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Network and web lookups">
        <SettingsCard>
          <SettingsSwitch
            label="Web lookups"
            hint="Lets ImageSearch (Wikimedia Commons), Map (Photon geocoding and OpenStreetMap tiles), and https Image links fetch through the Paseo daemon with private-IP protection and caching."
            value={values.webLookups}
            onValueChange={(webLookups) => {
              void save({ ...values, webLookups }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Files">
        <SettingsCard>
          <SettingsInput
            ref={storageInputRef}
            label="Thread storage directory"
            hint={
              storageInfo
                ? `Stores per-thread temporary files ($BB_THREAD_STORAGE). Leave empty to use the default directory (${storageInfo.defaultDir}). Applies to new sessions.`
                : "Stores per-thread temporary files ($BB_THREAD_STORAGE). Leave empty to use the system default directory. Applies to new sessions."
            }
            initialValue={values.storageDir}
            placeholder={storageInfo?.defaultDir ?? "System default temp directory"}
            error={storageError}
            onChangeText={(text) => {
              setPickerError(null);
              setStorageDraft(text);
            }}
          />
          <SettingsAction
            label="Choose folder"
            hint={
              storageInfo
                ? `Current effective directory: ${storageInfo.effectiveDir}`
                : "Open the native folder picker to select a directory."
            }
            actionLabel={picking ? "Opening…" : "Browse…"}
            disabled={picking}
            onPress={() => {
              void handleBrowseStorageDir();
            }}
          />
          <SettingsAction
            label="Apply storage directory"
            hint="Clear the input and click Save to restore the default directory."
            actionLabel="Save"
            disabled={!storageDirty || storageValidationError !== null}
            onPress={() => {
              if (storageDraft !== null) void saveStorageDir(storageDraft);
            }}
          />
        </SettingsCard>

        <SettingsCard>
          <SettingsInput
            label="Extra folders"
            hint="Comma-separated folders, besides the workspace, thread storage and /tmp, that Load, Snippet and Image can read."
            initialValue={values.extraFolders}
            placeholder="~/dev/scratch"
            onChangeText={setFolders}
          />
          <SettingsAction
            label="Apply folder changes"
            actionLabel="Save"
            disabled={folders === null || folders === values.extraFolders}
            onPress={() => {
              if (folders !== null) void save({ ...values, extraFolders: folders }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}
