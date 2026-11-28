import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { formatClock } from '@/core/format';
import { sessionTotals } from '@/core/stats';
import { leaveSummary, startAnotherSession } from '@/controller/focusController';
import { useFlow, useSession, useSessionBlocks, useSessionBreaks } from '@/store/selectors';
import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useCountUp } from './useCountUp';

export function SummaryScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const flow = useFlow();
  const sessionId = flow.kind === 'summary' ? flow.sessionId : null;
  const session = useSession(sessionId);
  const blocks = useSessionBlocks(sessionId);
  const breaks = useSessionBreaks(sessionId);
  const trackedMs = useCountUp(
    session === null ? 0 : sessionTotals(session, blocks, breaks).actualMs,
    reduced
  );

  if (session === null) return null;

  const totals = sessionTotals(session, blocks, breaks);

  return (
    <Screen scroll>
      <View className="relative flex-1 gap-6 pb-8 pt-12">
        <Svg
          pointerEvents="none"
          style={{ position: 'absolute', top: -80, right: -40, width: 320, height: 320 }}
          viewBox="0 0 320 320">
          <Defs>
            <LinearGradient id="summary-apricot" x1="1" y1="0" x2="0" y2="1">
              <Stop
                offset="0"
                stopColor={t.secondaryContainer}
                stopOpacity={reduced ? 0.2 : 0.32}
              />
              <Stop offset="1" stopColor={t.secondaryContainer} stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="summary-pine" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={t.brandPine} stopOpacity={reduced ? 0.14 : 0.22} />
              <Stop offset="1" stopColor={t.brandPine} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Circle cx={260} cy={60} r={160} fill="url(#summary-apricot)" />
          <Circle cx={40} cy={30} r={140} fill="url(#summary-pine)" />
        </Svg>

        <View className="items-start gap-2">
          <View
            className="flex-row items-center gap-2 rounded-full px-3 py-1"
            style={{ backgroundColor: t.surfaceVariant }}>
            <Icon name="check-circle" size={16} color={t.accent} />
            <Text variant="micro" color={t.accent}>
              SESSION WRAPPED
            </Text>
          </View>
          <Text variant="title">Session complete.</Text>
          <Text variant="meta" color={t.textSecondary}>
            {session.label || 'Focus session'} · {totals.blockCount} blocks
          </Text>
        </View>

        <View
          className="gap-4 rounded-3xl border p-5"
          style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
          <Animated.View
            entering={reduced ? undefined : FadeInDown.delay(60).duration(DUR.base)}
            className="flex-row items-center justify-between">
            <Text variant="heading">Actual focus</Text>
            <Text variant="monoLarge" numeric color={t.accent}>
              {formatClock(trackedMs)}
            </Text>
          </Animated.View>
          <View style={{ height: 1, backgroundColor: t.outlineVariant, opacity: 0.6 }} />
          <Animated.View
            entering={reduced ? undefined : FadeInDown.delay(140).duration(DUR.base)}
            className="gap-3">
            {[
              { label: 'Planned', value: formatClock(totals.plannedMs), color: t.text },
              {
                label: 'Extra',
                value: `+${formatClock(totals.extraMs)}`,
                color: t.accentSecondary,
              },
              { label: 'Breaks', value: formatClock(totals.breakMs), color: t.text },
              { label: 'Blocks', value: String(totals.blockCount), color: t.text },
            ].map((row) => (
              <View key={row.label} className="flex-row items-center justify-between">
                <Text variant="meta" color={t.textSecondary}>
                  {row.label}
                </Text>
                <Text variant="mono" numeric color={row.color}>
                  {row.value}
                </Text>
              </View>
            ))}
          </Animated.View>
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
