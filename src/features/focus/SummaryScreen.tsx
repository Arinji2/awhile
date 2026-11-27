import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { formatDuration } from '@/core/format';
import { sessionTotals } from '@/core/stats';
import { leaveSummary, startAnotherSession } from '@/controller/focusController';
import { useFlow, useSession, useSessionBlocks, useSessionBreaks } from '@/store/selectors';
import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { Button } from '@/ui/Button';
import { MetricPair } from '@/ui/MetricPair';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

interface Row {
  label: string;
  value: string;
  variant?: 'primary' | 'secondary' | 'delta';
}

export function SummaryScreen() {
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
      <View className="flex-1 gap-6 py-4">
        <Text variant="heading" className="text-center">
          Session complete.
        </Text>

        <View className="gap-5">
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
            onPress={() => void leaveSummary('insights')}
          />
          <Button
            label="Start another session"
            variant="secondary"
            onPress={() => void startAnotherSession()}
          />
        </View>
      </View>
    </Screen>
  );
}
