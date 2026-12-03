import { useSettings, type PluginSurfaceProps, type SettingsState } from "@getpaseo/plugin/client";
import { Loading, SettingsAction, SettingsCard, SettingsInput, SettingsRow, SettingsSection, SettingsSelect, SettingsSwitch } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { Text } from "react-native";
import type { SettingsDefinition } from "@getpaseo/plugin";
import type { ZodType } from "zod";
import { diffSettings, graphSettings, parseAppearance, type DiffAppearance } from "../shared/settings";
import { useMeasuredFont } from "./DiffFont";

type Ready<S extends ZodType> = Extract<SettingsState<S>, { status: "ready" }>;
const views = [{ value: "current", label: "Auto" }, { value: "all", label: "All" }] as const;
const layouts = [
  { value: "auto", label: "Automatic (split on wide screens)" },
  { value: "always", label: "Always side by side" },
  { value: "never", label: "Always inline" },
] as const;

export function PluginSettings({ theme, layout }: PluginSurfaceProps) {
  return (
    <>
      <Section title="Graph" definition={graphSettings}>
        {(settings) => (
          <SettingsCard>
            <SettingsSelect label="Default view" hint="Used when this repository has no saved Graph selection." options={views} value={settings.values.defaultView} disabled={settings.saving} error={settings.saveError} onValueChange={(defaultView) => void settings.save({ defaultView }, settings.revision)} />
          </SettingsCard>
        )}
      </Section>
      <Section title="Diff" definition={diffSettings}>
        {(settings) => <Fields key={settings.revision} settings={settings} theme={theme} layout={layout} />}
      </Section>
    </>
  );
}

function Section<S extends ZodType>({ title, definition, children }: { title: string; definition: SettingsDefinition<S>; children: (settings: Ready<S>) => ReactNode }) {
  const settings = useSettings(definition);
  return (
    <SettingsSection title={title}>
      {settings.status === "loading" ? (
        <Loading />
      ) : settings.status === "ready" ? (
        children(settings)
      ) : (
        <SettingsCard>
          <SettingsRow label={`${title} settings`} error={settings.error} />
          {settings.status === "invalid" ? (
            <SettingsAction label="Restore defaults" actionLabel="Reset" disabled={settings.saving} onPress={() => void settings.reset()} error={settings.saveError} />
          ) : (
            <SettingsAction label="Reload settings" actionLabel="Retry" onPress={() => void settings.reload()} />
          )}
        </SettingsCard>
      )}
    </SettingsSection>
  );
}

function Fields({ settings, theme, layout }: Pick<PluginSurfaceProps, "theme" | "layout"> & { settings: Ready<typeof diffSettings.schema> }) {
  const { fontFamily, fontSize } = settings.values;
  const [font, setFont] = useState(fontFamily ?? "");
  const [size, setSize] = useState(fontSize?.toString() ?? "");
  const draft = parseAppearance(font, size);
  const errors = draft.error?.flatten().fieldErrors;
  const measured = useMeasuredFont(layout.platform, draft.success ? draft.data : settings.values);
  const changed = draft.success && (draft.data.fontFamily !== fontFamily || draft.data.fontSize !== fontSize);
  const save = (next: Partial<DiffAppearance>) => {
    if (draft.success) void settings.save({ ...settings.values, ...draft.data, ...next }, settings.revision);
  };
  return (
    <>
      <SettingsCard>
        <SettingsSelect
          label="Diff layout"
          hint="Automatic switches to inline below 900 px. The toolbar can override this per tab."
          options={layouts}
          value={settings.values.sideBySide}
          disabled={settings.saving}
          onValueChange={(sideBySide) => save({ sideBySide })}
          error={settings.saveError}
        />
        <SettingsSwitch label="Syntax highlighting" hint="Colour keywords, types, functions, strings, comments and tags by language." value={settings.values.syntaxHighlight} disabled={settings.saving} onValueChange={(syntaxHighlight) => save({ syntaxHighlight })} />
        <SettingsSwitch label="Wrap long lines" hint="When off, long lines scroll horizontally at their measured width." value={settings.values.wrap} disabled={settings.saving} onValueChange={(wrap) => save({ wrap })} />
        <SettingsSwitch label="Overview ruler" hint="Show clickable added/removed change markers beside the diff." value={settings.values.showOverviewRuler} disabled={settings.saving} onValueChange={(showOverviewRuler) => save({ showOverviewRuler })} />
      </SettingsCard>
      <SettingsCard>
        <SettingsInput label="Code Font" hint="Name of an installed monospace font. Leave blank for the platform default." initialValue={fontFamily ?? ""} onChangeText={setFont} placeholder="Default" disabled={settings.saving} error={errors?.fontFamily && "Enter one font family name (up to 128 characters)."} />
        <SettingsInput label="Font Size" hint="Size in pixels, from 6 to 100. Leave blank for the default." initialValue={fontSize?.toString() ?? ""} onChangeText={setSize} placeholder="Default (14)" disabled={settings.saving} error={errors?.fontSize && "Enter a number from 6 to 100."} />
        <SettingsRow label="Preview" error={measured.pending ? null : measured.error}>
          {measured.probe}
          {draft.success && measured.font && !measured.error && <Text style={[measured.font.code, { color: theme.colors.foreground }]}>{'const greeting: string = "你好，Paseo";'}</Text>}
        </SettingsRow>
        <SettingsAction label="Apply to diff text and line numbers" actionLabel="Save font" disabled={!changed || measured.pending || !!measured.error || settings.saving} error={settings.saveError} onPress={() => { if (draft.success) save(draft.data); }} />
      </SettingsCard>
    </>
  );
}
