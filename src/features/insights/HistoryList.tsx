import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { MS } from '@/core/constants';
import { dayKey, formatClockTime, minutesOfDay } from '@/core/time';
import { formatDuration } from '@/core/format';
import { sessionTotals } from '@/core/stats';
import type { Session } from '@/core/types';
import { useBlocks, useBreaks, useSessions } from '@/store/selectors';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Item =
  { kind: 'header'; id: string; title: string } | { kind: 'session'; id: string; session: Session };

function dayHeader(key: string, now: number): string {
  if (key === dayKey(now)) return 'Today';
  if (key === dayKey(now - MS.day)) return 'Yesterday';
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  const weekday = WEEKDAYS[date.getDay()] ?? '';
  const monthName = MONTHS[date.getMonth()] ?? '';
  return `${weekday} ${day} ${monthName}`;
}

function reasonText(reason: string): string {
  if (reason === 'completed') return 'Completed';
  if (reason === 'hard_stop') return 'Hard stop';
  return 'Ended early';
}

export function HistoryList({ now }: { now: number }) {
  const { t } = useTheme();
  const sessions = useSessions();
  const blocks = useBlocks();
  const breaks = useBreaks();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const items = useMemo(() => {
    const grouped = new Map<string, Session[]>();
    for (const session of [...sessions].sort((a, b) => b.startedAt - a.startedAt)) {
      const key = dayKey(session.startedAt);
      const list = grouped.get(key);
      if (list) list.push(session);
      else grouped.set(key, [session]);
    }
    const result: Item[] = [];
    for (const [key, list] of grouped) {
      result.push({ kind: 'header', id: `header-${key}`, title: dayHeader(key, now) });
      for (const session of list) result.push({ kind: 'session', id: session.id, session });
    }
    return result;
  }, [sessions, now]);

  if (sessions.length === 0) {
    return (
      <View className="py-8">
        <Text variant="meta" color={t.textSecondary} className="text-center">
          Your sessions will show up here.
        </Text>
      </View>
    );
  }

  const toggle = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      scrollEnabled={false}
      renderItem={({ item }) => {
        if (item.kind === 'header') {
          return (
            <View className="mt-5 pb-2">
              <Text variant="label" color={t.textSecondary}>
                {item.title}
              </Text>
            </View>
          );
        }
        const session = item.session;
        const totals = sessionTotals(session, blocks, breaks);
        const isOpen = expanded.has(session.id);
        const sessionBlocks = blocks.filter((block) => block.sessionId === session.id);
        const sessionBreaks = breaks.filter((entry) => entry.sessionId === session.id);
        return (
          <View
            className="rounded-2xl px-4 py-3"
            style={{ backgroundColor: t.surface, marginBottom: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${session.label || 'Focus session'}, ${formatDuration(
                totals.actualMs
              )} tracked`}
              accessibilityState={{ expanded: isOpen }}
              onPress={() => toggle(session.id)}
              className="min-h-12 justify-center">
              <View className="flex-row items-baseline justify-between gap-3">
                <Text variant="label" numberOfLines={1} className="flex-1">
                  {session.label || 'Focus session'}
                </Text>
                <Text variant="meta" numeric color={t.textSecondary}>
                  {formatClockTime(minutesOfDay(session.startedAt))}
                </Text>
              </View>
              <View className="mt-1 flex-row items-baseline gap-2">
                <Text variant="meta" color={t.textSecondary} numeric>
                  {formatDuration(totals.actualMs)} tracked
                </Text>
                {totals.extraMs >= 1000 ? (
                  <Text variant="meta" color={t.accent} numeric>
                    +{formatDuration(totals.extraMs)}
                  </Text>
                ) : null}
              </View>
            </Pressable>
            {isOpen ? (
              <View className="mt-3 gap-2 border-t pt-3" style={{ borderTopColor: t.border }}>
                {sessionBlocks.map((block) => (
                  <Text key={block.id} variant="meta" color={t.textSecondary} numberOfLines={3}>
                    {formatDuration(block.plannedMs)} planned · {formatDuration(block.activeMs)}{' '}
                    tracked
                    {block.activeMs > block.plannedMs
                      ? ` · +${formatDuration(block.activeMs - block.plannedMs)}`
                      : ''}{' '}
                    · {reasonText(block.endReason)}
                  </Text>
                ))}
                {sessionBreaks.map((entry) => (
                  <Text key={entry.id} variant="meta" color={t.textSecondary}>
                    {formatDuration(entry.durationMs)} break
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}
