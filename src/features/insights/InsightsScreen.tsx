import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MS } from '@/core/constants';
import { formatDuration } from '@/core/format';
import {
  dailySummaries,
  durationSweetSpot,
  focusWindows,
  labelBreakdown,
  plannedVsActual,
  shortBlockSuggestion,
  typicalBlockMs,
} from '@/core/stats';
import { dayKey, startOfWeek } from '@/core/time';
import { useBlocks, useSessions } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { HistoryList } from './HistoryList';
import { RecordsCard } from './RecordsCard';
import { WeekChart } from './WeekChart';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDate(ts: number): string {
  const date = new Date(ts);
  return `${WEEKDAYS[date.getDay()] ?? ''} ${date.getDate()} ${MONTHS[date.getMonth()] ?? ''}`;
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  const { t } = useTheme();
  return (
    <View className="flex-row items-baseline justify-between gap-4 py-2">
      <Text variant="meta" color={t.textSecondary} numberOfLines={2} style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Text
        variant="mono"
        numeric
        color={accent ? t.accentSecondary : undefined}
        numberOfLines={1}
        style={{ flexShrink: 0 }}>
        {value}
      </Text>
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  const { t } = useTheme();
  return (
    <View
      className="gap-3 rounded-3xl border p-4"
      style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
      {children}
    </View>
  );
}

export function InsightsScreen() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const blocks = useBlocks();
  const sessions = useSessions();
  const [now, setNow] = useState(0);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedBar, setSelectedBar] = useState<number | null>(null);
  const [selectedWindow, setSelectedWindow] = useState(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    return () => cancelAnimationFrame(frame);
  }, []);

  const daily = useMemo(() => dailySummaries(blocks, sessions), [blocks, sessions]);
  const weekStart = now === 0 ? 0 : startOfWeek(now - weekOffset * 7 * MS.day);
  const plannedVs = plannedVsActual(blocks);
  const extraMs = blocks.reduce(
    (sum, block) => sum + Math.max(0, block.activeMs - block.plannedMs),
    0
  );
  const suggestion = shortBlockSuggestion(blocks);
  const windows = useMemo(() => focusWindows(blocks), [blocks]);
  const sweetSpots = useMemo(() => durationSweetSpot(blocks), [blocks]);
  const labelShares = useMemo(() => labelBreakdown(blocks, sessions), [blocks, sessions]);
  const activeWindow = windows[selectedWindow] ?? windows[0];
  const sweetSpot = sweetSpots.reduce(
    (best, item) => (item.completionPct > best.completionPct ? item : best),
    sweetSpots[0] ?? { minutes: 25, completionPct: 0, likedCount: 0, count: 0 }
  );

  const weekLabel =
    weekOffset === 0 || now === 0
      ? 'This week'
      : `${shortDate(weekStart)} – ${shortDate(weekStart + 6 * MS.day)}`;

  const tryShorter = () => {
    if (suggestion === null) return;
    const ui = useUiStore.getState();
    ui.setDraftDuration(suggestion);
    ui.setTab('focus');
  };

  return (
    <Screen
      scroll
      edges={['top']}
      contentContainerStyle={{ paddingBottom: 64 + insets.bottom + 24 }}>
      <View className="gap-5 pb-4 pt-8">
        <View className="flex-row items-center justify-between">
          <Text variant="title">Insights</Text>
          <View className="flex-row items-center gap-1">
            <PressableScale
              haptic
              accessibilityRole="button"
              accessibilityLabel="Previous week"
              hitSlop={12}
              onPress={() => {
                setSelectedBar(null);
                setWeekOffset((value) => value + 1);
              }}
              style={{
                backgroundColor: t.surfaceContainer,
                borderColor: t.outlineVariant,
                borderWidth: 1,
              }}
              className="h-9 w-9 items-center justify-center rounded-full">
              <Icon name="chevron-left" size={18} color={t.text} />
            </PressableScale>
            <Text variant="meta">{weekLabel}</Text>
            <PressableScale
              haptic
              accessibilityRole="button"
              accessibilityLabel="Next week"
              accessibilityState={{ disabled: weekOffset === 0 }}
              disabled={weekOffset === 0}
              hitSlop={12}
              onPress={() => {
                setSelectedBar(null);
                setWeekOffset((value) => Math.max(0, value - 1));
              }}
              style={{
                backgroundColor: t.surfaceContainer,
                borderColor: t.outlineVariant,
                borderWidth: 1,
              }}
              className="h-9 w-9 items-center justify-center rounded-full">
              <Icon
                name="chevron-right"
                size={18}
                color={weekOffset === 0 ? t.outlineVariant : t.text}
              />
            </PressableScale>
          </View>
        </View>

        <Card>
          <WeekChart
            daily={daily}
            weekStart={weekStart}
            todayKey={now === 0 ? '' : dayKey(now)}
            selected={selectedBar}
            onSelect={(index) => setSelectedBar((current) => (current === index ? null : index))}
          />
          <Text variant="meta" color={t.textSecondary} className="text-center">
            Rest days are part of the rhythm.
          </Text>
        </Card>

        <View
          className="rounded-3xl border p-4"
          style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
          <Row label="Typical block" value={formatDuration(typicalBlockMs(blocks))} />
          <View style={{ height: 1, backgroundColor: t.outlineVariant, opacity: 0.6 }} />
          <Row
            label="Planned vs actual"
            value={`${formatDuration(plannedVs.plannedMs)} → ${formatDuration(plannedVs.actualMs)}`}
          />
          <View style={{ height: 1, backgroundColor: t.outlineVariant, opacity: 0.6 }} />
          <Row label="Extra time" value={`+${formatDuration(extraMs)}`} accent />
        </View>

        <Card>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon name="sun" size={18} color={t.accentSecondary} />
              <Text variant="heading">Peak focus window</Text>
            </View>
            <Text variant="micro" uppercase color={t.accent}>
              On device
            </Text>
          </View>
          {blocks.length === 0 ? (
            <Text variant="meta" color={t.textSecondary}>
              Your focus windows will show up here.
            </Text>
          ) : (
            <>
              <Text variant="meta" color={t.textSecondary}>
                {activeWindow?.label} blocks finish {activeWindow?.completionPct ?? 0}% of the time
                ({formatDuration(activeWindow?.averageMs ?? 0)} avg).
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {windows.map((window, index) => (
                  <PressableScale
                    key={window.key}
                    haptic
                    accessibilityRole="button"
                    accessibilityLabel={`${window.label} ${window.completionPct}%`}
                    onPress={() => setSelectedWindow(index)}
                    className="w-[46%] gap-1 rounded-2xl border p-2"
                    style={{
                      backgroundColor: index === selectedWindow ? t.surfaceVariant : t.surfaceLow,
                      borderColor: index === selectedWindow ? t.accent : t.outlineVariant,
                    }}>
                    <Text variant="micro" color={t.textSecondary}>
                      {window.label}
                    </Text>
                    <Text variant="mono">{window.completionPct}%</Text>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: t.surfaceHighest }}>
                      <View
                        style={{
                          width: `${window.completionPct}%`,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: index === selectedWindow ? t.accent : t.accentSecondary,
                        }}
                      />
                    </View>
                  </PressableScale>
                ))}
              </View>
            </>
          )}
        </Card>

        <Card>
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Icon name="target" size={18} color={t.accent} />
              <Text variant="heading">Block sweet spot</Text>
            </View>
            <Text variant="mono" color={t.accent}>
              {sweetSpot.minutes} min
            </Text>
          </View>
          {blocks.length === 0 ? (
            <Text variant="meta" color={t.textSecondary}>
              Finish a few blocks to find your sweet spot.
            </Text>
          ) : (
            <>
              <Text variant="meta" color={t.textSecondary}>
                {sweetSpot.minutes} min blocks have your highest completion (
                {sweetSpot.completionPct}%) and {sweetSpot.likedCount} liked ratings.
              </Text>
              <View className="flex-row gap-2">
                {sweetSpots.slice(0, 3).map((spot) => (
                  <View
                    key={spot.minutes}
                    className="flex-1 gap-0.5 rounded-2xl p-2"
                    style={{
                      backgroundColor:
                        spot.minutes === sweetSpot.minutes ? t.surfaceVariant : t.surfaceLow,
                      borderColor: spot.minutes === sweetSpot.minutes ? t.accent : t.outlineVariant,
                      borderWidth: 1,
                    }}>
                    <Text variant="micro" color={t.textSecondary}>
                      {spot.minutes} min
                    </Text>
                    <Text
                      variant="mono"
                      color={spot.minutes === sweetSpot.minutes ? t.accent : t.text}>
                      {spot.completionPct}% done
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </Card>

        <Card>
          <Text variant="heading">Where your time went</Text>
          {labelShares.length === 0 ? (
            <Text variant="meta" color={t.textSecondary}>
              Your labelled sessions will show up here.
            </Text>
          ) : (
            <View className="gap-2">
              {labelShares.map((share, index) => (
                <View key={share.label} className="gap-1">
                  <View className="flex-row items-center justify-between">
                    <Text variant="meta">{share.label}</Text>
                    <Text variant="mono" numeric>
                      {formatDuration(share.ms)}
                    </Text>
                  </View>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: t.surfaceHighest }}>
                    <View
                      style={{
                        width: `${share.pct}%`,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor:
                          [t.accent, t.accentSecondary, t.tertiary][index] ?? t.accent,
                      }}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        {suggestion !== null ? (
          <View
            className="gap-3 rounded-3xl border p-4"
            style={{ backgroundColor: t.surfaceVariant, borderColor: t.outlineVariant }}>
            <Text variant="meta" color={t.text}>
              You often wrap up a little before your planned time. A shorter block, like{' '}
              {suggestion} min, might fit.
            </Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Try ${suggestion} minutes`}
              onPress={tryShorter}
              style={{
                backgroundColor: t.primaryFill,
                borderColor: t.inversePrimary,
                borderBottomWidth: 2,
              }}
              className="h-10 justify-center self-start rounded-full px-5">
              <Text variant="meta" color={t.onAccent}>
                Try {suggestion} min
              </Text>
            </PressableScale>
          </View>
        ) : null}

        <RecordsCard blocks={blocks} daily={daily} />

        <View>
          <Text variant="heading" className="mb-2">
            History
          </Text>
          <HistoryList now={now} />
        </View>
      </View>
    </Screen>
  );
}
