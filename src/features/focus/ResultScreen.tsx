import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { assessBurnout } from '@/core/burnout';
import { MS } from '@/core/constants';
import { effectiveLevel } from '@/core/extension';
import { formatClock, formatMinutes } from '@/core/format';
import type { Rating } from '@/core/types';
import {
  finishSession,
  rateBlock,
  startAnotherBlock,
  startBreak,
} from '@/controller/focusController';
import {
  useBlock,
  useBlocks,
  useBreaks,
  useFlow,
  usePrefs,
  useProfile,
  useSessions,
} from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerRing } from '@/ui/TimerRing';
import { useCountUp } from './useCountUp';

const RATINGS: readonly { value: Rating; label: string }[] = [
  { value: 'liked', label: 'Liked it' },
  { value: 'okay', label: 'It was okay' },
  { value: 'too_much', label: 'Too much' },
];

export function ResultScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const flow = useFlow();
  const blockId = flow.kind === 'result' ? flow.blockId : null;
  const block = useBlock(blockId);
  const blocks = useBlocks();
  const breaks = useBreaks();
  const sessions = useSessions();
  const profile = useProfile();
  const prefs = usePrefs();
  const { open } = useSheet();
  const [noted, setNoted] = useState(false);
  const trackedMs = useCountUp(block?.activeMs ?? 0, reduced);
  const rippleProgress = useSharedValue(0);

  useEffect(() => {
    if (block === null || reduced) {
      rippleProgress.value = 0;
      return;
    }
    rippleProgress.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }),
      -1
    );
    return () => cancelAnimation(rippleProgress);
  }, [block, reduced, rippleProgress]);

  const rippleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.85 + rippleProgress.value * 0.6 }],
    opacity: 0.65 * (1 - rippleProgress.value),
  }));

  if (block === null) return null;

  const burnout = assessBurnout({
    now: block.endedAt,
    level: effectiveLevel(profile, prefs.extensionLevel),
    enabled: prefs.burnoutGuard,
    blocks,
    breaks,
    sessions,
    activeSessionId: block.sessionId,
    profile,
  });
  const extraMs = Math.max(0, block.activeMs - block.plannedMs);
  const showFeedback = extraMs >= 1000;
  const rated = block.ratedAt !== null;
  const headline =
    block.endReason === 'completed'
      ? showFeedback
        ? 'Focus block complete.'
        : 'Block complete.'
      : 'Block ended.';

  const beforeNext = () => {
    if (showFeedback && !rated) void rateBlock(block.id, null);
  };

  const chooseRating = (rating: Rating) => {
    if (rated) return;
    void rateBlock(block.id, rating);
    setNoted(true);
  };

  return (
    <Screen scroll>
      <View className="flex-1 gap-6 py-4">
        <View className="items-center gap-4">
          <Animated.View
            entering={reduced ? undefined : ZoomIn.duration(550)}
            style={{ position: 'relative' }}>
            {reduced ? null : (
              <Animated.View
                pointerEvents="none"
                style={[
                  rippleStyle,
                  {
                    position: 'absolute',
                    inset: 8,
                    borderRadius: 999,
                    borderColor: t.secondaryContainer,
                    borderWidth: 2,
                  },
                ]}
              />
            )}
            <TimerRing
              size={120}
              progress={1}
              phase="complete"
              animationMs={400}
              accessibilityLabel="Block complete">
              <View
                className="h-12 w-12 items-center justify-center rounded-full"
                style={{ backgroundColor: t.surfaceVariant }}>
                <Icon name="check" size={28} color={t.accent} />
              </View>
            </TimerRing>
          </Animated.View>
          <Text variant="title" className="text-center">
            {headline}
          </Text>
          {showFeedback ? (
            <Text variant="meta" color={t.accentSecondary} className="text-center">
              {formatMinutes(extraMs / MS.minute)} quietly added along the way.
            </Text>
          ) : null}
        </View>

        <View
          className="gap-4 rounded-3xl border p-5"
          style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
          <Animated.View
            entering={reduced ? undefined : FadeInDown.delay(80).duration(DUR.base)}
            className="flex-row items-center justify-between">
            <Text variant="meta" color={t.textSecondary}>
              Tracked focus
            </Text>
            <Text variant="monoLarge" numeric color={t.accent}>
              {formatClock(trackedMs)}
            </Text>
          </Animated.View>
          <View style={{ height: 1, backgroundColor: t.outlineVariant, opacity: 0.6 }} />
          <Animated.View
            entering={reduced ? undefined : FadeInDown.delay(160).duration(DUR.base)}
            className="flex-row justify-between">
            <View className="items-start gap-1">
              <Text variant="meta" color={t.textSecondary}>
                Planned
              </Text>
              <Text variant="mono" numeric>
                {formatClock(block.plannedMs)}
              </Text>
            </View>
            {showFeedback ? (
              <View className="items-end gap-1">
                <Text variant="meta" color={t.textSecondary}>
                  Extra
                </Text>
                <Text variant="mono" numeric color={t.accentSecondary}>
                  +{formatClock(extraMs)}
                </Text>
              </View>
            ) : null}
          </Animated.View>
        </View>

        {showFeedback ? (
          <View
            className="gap-3 rounded-3xl border p-4"
            style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
            <View className="flex-row items-center justify-between">
              <Text variant="label">How did the extra time feel?</Text>
              <View className="min-h-8 justify-center">
                {noted ? (
                  <Animated.View entering={reduced ? undefined : FadeIn.duration(200)}>
                    <Text variant="meta" color={t.accent}>
                      Noted.
                    </Text>
                  </Animated.View>
                ) : (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="Skip feedback"
                    accessibilityState={{ disabled: rated }}
                    disabled={rated}
                    onPress={() => {
                      void rateBlock(block.id, null);
                      setNoted(true);
                    }}>
                    <Text variant="label" color={t.accent}>
                      Skip
                    </Text>
                  </PressableScale>
                )}
              </View>
            </View>
            <View className="flex-row gap-2">
              {RATINGS.map((rating) => {
                const selected = block.rating === rating.value;
                return (
                  <View key={rating.value} className="flex-1">
                    <PressableScale
                      haptic
                      accessibilityRole="button"
                      accessibilityLabel={rating.label}
                      accessibilityState={{ selected, disabled: rated }}
                      disabled={rated}
                      onPress={() => chooseRating(rating.value)}
                      style={{
                        backgroundColor: selected ? t.accent : t.surfaceSubtle,
                        borderColor: selected ? t.accent : t.border,
                      }}
                      className="min-h-12 items-center justify-center rounded-full border px-2">
                      <Text variant="meta" color={selected ? t.onAccent : t.text} numberOfLines={1}>
                        {rating.label}
                      </Text>
                    </PressableScale>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        <View className="gap-2">
          {burnout.suggestBreak ? (
            <Text variant="meta" color={t.textSecondary} className="text-center">
              {burnout.metrics.sessionBlocksSinceBreak} blocks without a break — a short rest helps.
            </Text>
          ) : null}
          <Button
            label="Take a break"
            onPress={() => {
              beforeNext();
              open('break', { onSelect: (minutes) => void startBreak(minutes) });
            }}
          />
          <Button
            label={`Another ${Math.round(block.plannedMs / MS.minute)} min block`}
            variant="secondary"
            style={{ height: 48 }}
            onPress={() => {
              beforeNext();
              void startAnotherBlock();
            }}
          />
          <Button
            label="Finish session"
            variant="text"
            style={{ height: 44 }}
            onPress={() => {
              beforeNext();
              void finishSession();
            }}
          />
        </View>
      </View>
    </Screen>
  );
}
