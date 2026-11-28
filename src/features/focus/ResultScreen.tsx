import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { MS } from '@/core/constants';
import { formatDuration } from '@/core/format';
import type { Rating } from '@/core/types';
import {
  finishSession,
  rateBlock,
  startAnotherBlock,
  startBreak,
} from '@/controller/focusController';
import { useBlock, useFlow } from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { MetricPair } from '@/ui/MetricPair';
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
  const { open } = useSheet();
  const [noted, setNoted] = useState(false);
  const trackedMs = useCountUp(block?.activeMs ?? 0, reduced);

  if (block === null) return null;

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
          <TimerRing
            size={120}
            progress={1}
            phase="complete"
            animationMs={400}
            accessibilityLabel="Block complete">
            <Icon name="check" size={40} color={t.success} />
          </TimerRing>
          <Text variant="heading" className="text-center">
            {headline}
          </Text>
          {showFeedback ? (
            <Text variant="meta" color={t.accent} className="text-center">
              {formatDuration(extraMs)} quietly added along the way.
            </Text>
          ) : null}
        </View>

        <View className="gap-5">
          <Animated.View entering={reduced ? undefined : FadeInDown.delay(0).duration(DUR.base)}>
            <MetricPair label="Tracked focus" value={formatDuration(trackedMs)} variant="primary" />
          </Animated.View>
          <Animated.View entering={reduced ? undefined : FadeInDown.delay(60).duration(DUR.base)}>
            <View className="flex-row gap-8">
              <MetricPair label="Planned" value={formatDuration(block.plannedMs)} />
              {showFeedback ? (
                <MetricPair label="Extra" value={formatDuration(extraMs)} variant="delta" />
              ) : null}
            </View>
          </Animated.View>
        </View>

        {showFeedback ? (
          <View className="gap-3 rounded-2xl p-4" style={{ backgroundColor: t.surface }}>
            <Text variant="label">How did the extra time feel?</Text>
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
            <View className="min-h-6">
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
                  }}
                  className="min-h-12 justify-center self-start">
                  <Text variant="label" color={t.accent}>
                    Skip
                  </Text>
                </PressableScale>
              )}
            </View>
          </View>
        ) : null}

        <View className="gap-2">
          <Button
            label="Take a break"
            variant="secondary"
            style={{ height: 48 }}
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
            variant="secondary"
            style={{ height: 48 }}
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
