import { useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import { SettingsAction, SettingsCard, SettingsInput, SettingsSection, SettingsSelect, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import React from "react";
import { Text, View } from "react-native";
import { genuiSettings } from "../shared/settings";
import { formatFontScale } from "../shared/logic/ui-prefs";
import { setFontScale, useFontScale } from "./font-scale";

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
  const [folders, setFolders] = React.useState<string | null>(null);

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
