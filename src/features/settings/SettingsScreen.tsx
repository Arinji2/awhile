import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';

import { EXTENSION_MAX_OPTIONS_MIN } from '@/core/constants';
import { formatClockTime } from '@/core/time';
import type { ExtensionLevel, ThemeChoice } from '@/core/types';
import { exportData, pickImportFile, type ImportSelection } from '@/services/dataIO';
import { cancelPending, ensurePermission, scheduleTest } from '@/services/notifications';
import { stopChime } from '@/services/sound';
import { clearAllStorage, flushPersist } from '@/store/persistence';
import { useFlow, usePrefs } from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Banner } from '@/ui/Banner';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Segmented, type SegmentedOption } from '@/ui/Segmented';
import { Text } from '@/ui/Text';
import { Toast } from '@/ui/Toast';

const THEMES: readonly SegmentedOption<ThemeChoice>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'colorful', label: 'Colorful' },
];
const LEVELS: readonly SegmentedOption<ExtensionLevel>[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'intense', label: 'Intense' },
  { value: 'extreme', label: 'Extreme' },
];

type ImportData = Extract<ImportSelection, { ok: true }>;

function Section({
  title,
  children,
  tone = 'primary',
}: {
  title: string;
  children: ReactNode;
  tone?: 'primary' | 'secondary';
}) {
  const { t } = useTheme();
  return (
    <View className="gap-3 py-3">
      <Text variant="micro" uppercase color={tone === 'primary' ? t.accent : t.accentSecondary}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function GroupedCard({ children }: { children: ReactNode }) {
  const { t } = useTheme();
  return (
    <View
      className="overflow-hidden rounded-3xl border"
      style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
      {children}
    </View>
  );
}

function Hairline() {
  const { t } = useTheme();
  return <View style={{ height: 1, backgroundColor: t.outlineVariant, opacity: 0.6 }} />;
}

function FlatSwitchRow({
  label,
  sublabel,
  value,
  onValueChange,
}: {
  label: string;
  sublabel?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { t } = useTheme();
  return (
    <PressableScale
      haptic
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={sublabel}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      className="min-h-14 flex-row items-center justify-between gap-4 px-4 py-3">
      <View className="flex-1 gap-0.5">
        <Text variant="label">{label}</Text>
        {sublabel ? (
          <Text variant="meta" color={t.textSecondary}>
            {sublabel}
          </Text>
        ) : null}
      </View>
      <View
        className="h-8 w-[52px] justify-center rounded-full px-1"
        style={{ backgroundColor: value ? t.primaryFill : t.surfaceHighest }}>
        <View
          className="h-6 w-6 rounded-full"
          style={{
            backgroundColor: t.onAccent,
            transform: [{ translateX: value ? 20 : 0 }],
          }}
        />
      </View>
    </PressableScale>
  );
}

function FlatActionRow({
  label,
  value,
  onPress,
  destructive = false,
}: {
  label: string;
  value?: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const { t } = useTheme();
  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-14 flex-row items-center justify-between gap-3 px-4 py-3">
      <Text variant="label" color={destructive ? t.error : t.text}>
        {label}
      </Text>
      <View className="flex-row items-center gap-1">
        {value ? (
          <Text variant="meta" color={t.textSecondary} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
        <Icon name="chevron-right" size={18} color={t.textSecondary} />
      </View>
    </PressableScale>
  );
}

export function SettingsScreen() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const prefs = usePrefs();
  const flow = useFlow();
  const { open, close } = useSheet();
  const [notice, setNotice] = useState<{
    message: string;
    tone: 'info' | 'warn';
    visible: boolean;
  } | null>(null);
  const [alertDenied, setAlertDenied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => setNotice(null), []);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    []
  );

  const showNotice = (message: string, tone: 'info' | 'warn' = 'info') => {
    setNotice({ message, tone, visible: true });
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setNotice((current) => (current === null ? null : { ...current, visible: false })),
      2000
    );
  };

  const patch = useAppStore.getState().patchPrefs;

  const hardStopLabel =
    prefs.hardStop.mode === 'off'
      ? 'Off'
      : prefs.hardStop.mode === 'noExtend'
        ? 'Never extend past planned time'
        : `Stop at ${formatClockTime(prefs.hardStop.minutesOfDay)}`;

  const testAlert = async () => {
    const permission = await ensurePermission();
    if (permission === 'denied') {
      setAlertDenied(true);
      return;
    }
    await scheduleTest(useAppStore.getState().prefs);
    showNotice('Test alert scheduled.');
  };

  const exportNow = () => {
    void exportData(useAppStore.getState()).then((error) => {
      showNotice(error ?? 'Exported', error === null ? 'info' : 'warn');
    });
  };

  const applyImport = (mode: 'merge' | 'replace', selection: ImportData) => {
    if (mode === 'merge') useAppStore.getState().importMerge(selection.data);
    else {
      useAppStore.getState().importReplace(selection.data);
      useUiStore.getState().initDraft(selection.data.prefs.lastDurationMin);
    }
    close();
    void flushPersist().then(() => showNotice(`Imported ${selection.summary.blocks} blocks`));
  };

  const importNow = async () => {
    if (flow.kind !== 'idle') {
      showNotice('Finish your current focus before importing.', 'warn');
      return;
    }
    const result = await pickImportFile();
    if (!result.ok) {
      if (result.canceled) return;
      showNotice(result.error, 'warn');
      return;
    }
    open('import', {
      summary: result.summary,
      droppedBlocks: result.droppedBlocks,
      onMerge: () => applyImport('merge', result),
      onReplace: () => applyImport('replace', result),
    });
  };

  const deleteAll = async () => {
    await cancelPending();
    await clearAllStorage();
    useAppStore.getState().wipeAll();
    useUiStore.getState().reset();
    showNotice('All data deleted.');
  };

  return (
    <>
      <Screen
        scroll
        edges={['top']}
        contentContainerStyle={{ paddingBottom: 64 + insets.bottom + 24 }}>
        <View className="gap-2 pb-4 pt-8">
          <Text variant="title">Settings</Text>
          {alertDenied ? (
            <Banner
              tone="warn"
              message="Alerts are off. Allow notifications in system settings to receive them."
              actionLabel="Open settings"
              onAction={() => {
                setAlertDenied(false);
                void Linking.openSettings().catch(() => undefined);
              }}
            />
          ) : null}

          <Section title="Look">
            <Segmented
              options={THEMES}
              value={prefs.theme}
              onChange={(theme) => patch({ theme })}
            />
          </Section>

          <Section title="Surprise" tone="secondary">
            <GroupedCard>
              <FlatSwitchRow
                label="Surprise Extension"
                sublabel="Intense is the default. Every level has a firm limit."
                value={prefs.extensionEnabled}
                onValueChange={(extensionEnabled) => patch({ extensionEnabled })}
              />
              <Hairline />
              <View className="gap-4 p-4">
                <Segmented
                  options={LEVELS}
                  value={prefs.extensionLevel}
                  onChange={(extensionLevel) => patch({ extensionLevel })}
                />
                <Text variant="meta" color={t.textSecondary}>
                  Never go past
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  <Chip
                    label="Off"
                    selected={prefs.extensionMaxMin === null}
                    onPress={() => patch({ extensionMaxMin: null })}
                  />
                  {EXTENSION_MAX_OPTIONS_MIN.map((minutes) => (
                    <Chip
                      key={minutes}
                      label={`${minutes} min`}
                      selected={prefs.extensionMaxMin === minutes}
                      onPress={() => patch({ extensionMaxMin: minutes })}
                    />
                  ))}
                </View>
              </View>
              <Hairline />
              <FlatSwitchRow
                label="Burnout protection"
                sublabel="Eases or pauses extensions after heavy stretches."
                value={prefs.burnoutGuard}
                onValueChange={(burnoutGuard) => patch({ burnoutGuard })}
              />
              <Hairline />
              <FlatActionRow
                label="Hard stop"
                value={hardStopLabel}
                onPress={() =>
                  open('hardStop', {
                    hardStop: prefs.hardStop,
                    onApply: (hardStop) => patch({ hardStop }),
                  })
                }
              />
            </GroupedCard>
          </Section>

          <Section title="Alerts">
            <GroupedCard>
              <FlatSwitchRow
                label="Completion tune"
                sublabel="Play a short, happy tune when a block ends."
                value={prefs.sound}
                onValueChange={(sound) => {
                  if (!sound) stopChime();
                  patch({ sound });
                }}
              />
              <Hairline />
              <FlatSwitchRow
                label="Haptics"
                value={prefs.haptics}
                onValueChange={(haptics) => patch({ haptics })}
              />
              <Hairline />
              <FlatSwitchRow
                label="Keep screen on while timing"
                value={prefs.keepAwake}
                onValueChange={(keepAwake) => patch({ keepAwake })}
              />
              <Hairline />
              <PressableScale
                haptic
                accessibilityRole="button"
                accessibilityLabel="Send test alert in 5 seconds"
                onPress={() => void testAlert()}
                className="min-h-14 items-center justify-center px-4 py-3">
                <Text variant="label" color={t.accent}>
                  Send test alert in 5 seconds
                </Text>
              </PressableScale>
            </GroupedCard>
          </Section>

          <Section title="Data">
            <Text variant="body" color={t.textSecondary}>
              Everything stays on this device. Awhile has no account, no analytics, and doesn&apos;t
              monitor what you do.
            </Text>
            <GroupedCard>
              <FlatActionRow label="Export data" onPress={exportNow} />
              <Hairline />
              <FlatActionRow label="Import data" onPress={() => void importNow()} />
              <Hairline />
              <FlatActionRow
                label="Reset personalisation"
                onPress={() =>
                  open('confirm', {
                    title: 'Reset personalisation?',
                    message: 'This restores the default extension learning. Your history stays.',
                    confirmLabel: 'Reset',
                    onConfirm: () => {
                      useAppStore.getState().resetProfile();
                      showNotice('Personalisation reset.');
                    },
                  })
                }
              />
              <Hairline />
              <FlatActionRow
                label="Delete all data"
                destructive
                onPress={() =>
                  open('confirm', {
                    title: 'Delete all data?',
                    message: 'This permanently removes every session and setting on this device.',
                    confirmLabel: 'Delete everything',
                    destructive: true,
                    onConfirm: () => void deleteAll(),
                  })
                }
              />
            </GroupedCard>
          </Section>

          <View className="items-center gap-0.5 pb-4 pt-2">
            <Text variant="meta" color={t.textSecondary}>
              awhile · {Constants.expoConfig?.version ?? '1.0.0'}
            </Text>
            <Text variant="meta" color={t.textSecondary}>
              Stay a little longer.
            </Text>
          </View>
        </View>
      </Screen>
      {notice ? (
        <Toast
          message={notice.message}
          tone={notice.tone}
          visible={notice.visible}
          onHidden={hideToast}
        />
      ) : null}
    </>
  );
}
