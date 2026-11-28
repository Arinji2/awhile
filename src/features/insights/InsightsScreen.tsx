import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MS } from '@/core/constants';
import { formatDuration } from '@/core/format';
import {
  dailySummaries,
  plannedVsActual,
  shortBlockSuggestion,
  typicalBlockMs,
  weekSeries,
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

function Row({ label, value }: { label: string; value: string }) {
  const { t } = useTheme();
  return (
    <View className="flex-row items-baseline justify-between gap-4 py-2">
      <Text variant="meta" color={t.textSecondary} numberOfLines={2} style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Text variant="mono" numeric numberOfLines={1} style={{ flexShrink: 0 }}>
        {value}
      </Text>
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

  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    return () => cancelAnimationFrame(frame);
  }, []);

  const daily = useMemo(() => dailySummaries(blocks, sessions), [blocks, sessions]);
  const weekStart = now === 0 ? 0 : startOfWeek(now - weekOffset * 7 * MS.day);
  const week = useMemo(() => weekSeries(daily, weekStart), [daily, weekStart]);
  const totalFocusMs = week.reduce((sum, entry) => sum + entry.summary.focusMs, 0);
  const plannedVs = plannedVsActual(blocks);
  const extraMs = blocks.reduce(
    (sum, block) => sum + Math.max(0, block.activeMs - block.plannedMs),
    0
  );
  const suggestion = shortBlockSuggestion(blocks);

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
        <Text variant="title">Insights</Text>

        <View className="flex-row items-center justify-between">
          <PressableScale
            haptic
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            accessibilityState={{ disabled: false }}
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
            <Icon name="chevron-left" size={22} color={t.text} />
          </PressableScale>
          <Text variant="label">{weekLabel}</Text>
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
            <Icon name="chevron-right" size={22} color={weekOffset === 0 ? t.border : t.text} />
          </PressableScale>
        </View>

        <View
          className="gap-3 rounded-3xl border p-4"
          style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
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
        </View>

        <View
          className="rounded-3xl border p-4"
          style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
          <Row label="This week" value={formatDuration(totalFocusMs)} />
          <Row label="Typical block" value={formatDuration(typicalBlockMs(blocks))} />
          <Row
            label="Planned vs actual"
            value={`${formatDuration(plannedVs.plannedMs)} → ${formatDuration(plannedVs.actualMs)}`}
          />
          <Row label="Extra time" value={formatDuration(extraMs)} />
        </View>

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
                backgroundColor: t.accent,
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
