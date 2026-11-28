import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { formatDuration } from '@/core/format';
import { sessionTotals } from '@/core/stats';
import { leaveSummary, startAnotherSession } from '@/controller/focusController';
import { useFlow, useSession, useSessionBlocks, useSessionBreaks } from '@/store/selectors';
import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { MetricPair } from '@/ui/MetricPair';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

interface Row {
  label: string;
  value: string;
  variant?: 'primary' | 'secondary' | 'delta';
}

export function SummaryScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const flow = useFlow();
  const sessionId = flow.kind === 'summary' ? flow.sessionId : null;
  const session = useSession(sessionId);
  const blocks = useSessionBlocks(sessionId);
  const breaks = useSessionBreaks(sessionId);

  if (session === null) return null;

  const totals = sessionTotals(session, blocks, breaks);
  const rows: Row[] = [
    { label: 'Actual focus', value: formatDuration(totals.actualMs), variant: 'primary' },
    { label: 'Planned', value: formatDuration(totals.plannedMs) },
    { label: 'Extra', value: formatDuration(totals.extraMs), variant: 'delta' },
    { label: 'Breaks', value: formatDuration(totals.breakMs) },
    { label: 'Blocks', value: String(totals.blockCount) },
  ];

  return (
    <Screen scroll>
      <View className="relative flex-1 gap-6 pb-8 pt-12">
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -64,
            right: -48,
            width: 256,
            height: 256,
            borderRadius: 128,
            backgroundColor: t.secondaryContainer,
            opacity: reduced ? 0.18 : 0.24,
          }}
        />
        <View className="items-center gap-2">
          <View
            className="flex-row items-center gap-2 rounded-full px-3 py-1"
            style={{ backgroundColor: t.surfaceVariant }}>
            <Icon name="check-circle" size={16} color={t.accent} />
            <Text variant="micro" color={t.accent}>
              SESSION WRAPPED
            </Text>
          </View>
          <Text variant="title" className="text-center">
            Session complete.
          </Text>
          <Text variant="meta" color={t.textSecondary} className="text-center">
            {session.label || 'Focus session'} · {totals.blockCount} blocks
          </Text>
        </View>

        <View
          className="gap-4 rounded-3xl border p-5"
          style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
          <View style={{ height: 1, backgroundColor: t.outlineVariant, opacity: 0.6 }} />
          {rows.map((row, index) => (
            <Animated.View
              key={row.label}
              entering={reduced ? undefined : FadeInDown.delay(index * 60).duration(DUR.base)}>
              <MetricPair label={row.label} value={row.value} variant={row.variant} />
            </Animated.View>
          ))}
        </View>

        <View className="gap-3">
          <Button label="Done" onPress={() => void leaveSummary('focus')} />
          <Button
            label="View insights"
            variant="secondary"
            style={{ height: 48 }}
            onPress={() => void leaveSummary('insights')}
          />
          <Button
            label="Start another session"
            variant="text"
            style={{ height: 44 }}
            onPress={() => void startAnotherSession()}
          />
        </View>
      </View>
    </Screen>
  );
}
