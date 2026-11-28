import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { useBackHandler } from '@/app/useBackHandler';
import { formatClock } from '@/core/format';
import { snapshot } from '@/core/timer';
import { finishBlock, pauseBlock, resumeBlock, updateLabel } from '@/controller/focusController';
import { getPermissionStatus } from '@/services/notifications';
import { useActiveBlock, usePrefs, useRuntime, useSession } from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Banner } from '@/ui/Banner';
import { BrandMark } from '@/ui/BrandMark';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerRing, type RingPhase } from '@/ui/TimerRing';
import { TimerText } from '@/ui/TimerText';
import { useTicker } from './useTicker';

const styles = StyleSheet.create({
  numeralLayer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export function TimerScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const prefs = usePrefs();
  const block = useActiveBlock();
  const runtime = useRuntime();
  const session = useSession(runtime.sessionId);
  const now = useTicker(block !== null);
  const { open, close } = useSheet();
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  useEffect(() => {
    if (!prefs.keepAwake) return undefined;
    void activateKeepAwakeAsync('awhile-timer');
    return () => {
      void deactivateKeepAwake('awhile-timer');
    };
  }, [prefs.keepAwake]);

  const blockId = block?.id ?? null;
  useEffect(() => {
    let active = true;
    const frame = requestAnimationFrame(() => {
      void getPermissionStatus().then((status) => {
        if (active) setPermissionDenied(status === 'denied');
      });
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [blockId]);

  const snap = block === null ? null : snapshot(block, now);
  const paused = block !== null && block.status === 'paused';
  const finished = snap?.phase === 'done';

  const ringPop = useSharedValue(1);
  const dim = useSharedValue(0);

  useEffect(() => {
    if (reduced || blockId === null) {
      ringPop.value = 1;
      return;
    }
    ringPop.value = withSequence(
      withTiming(1.04, { duration: 75 }),
      withTiming(1, { duration: 75 })
    );
  }, [blockId, reduced, ringPop]);

  useEffect(() => {
    const target = paused ? 0.4 : 0;
    dim.value = reduced ? target : withTiming(target, { duration: 150 });
  }, [paused, reduced, dim]);

  const ringPopStyle = useAnimatedStyle(() => ({ transform: [{ scale: ringPop.value }] }));
  const dimStyle = useAnimatedStyle(() => ({ opacity: 1 - dim.value }));

  const openFinish = useCallback(() => {
    open('finish', { onConfirm: () => void finishBlock() });
  }, [open]);

  const handleBack = useCallback(() => {
    openFinish();
    return true;
  }, [openFinish]);
  useBackHandler(true, handleBack);

  useEffect(() => {
    if (finished) close();
  }, [finished, close]);

  if (block === null || snap === null) return null;

  const ringPhase: RingPhase = paused ? 'paused' : 'focus';
  const text = formatClock(snap.remainingMs);
  const ringSize = 248;
  const stateLabel = paused ? 'PAUSED' : 'FOCUS';
  const sublabel = paused ? 'Paused' : 'Time remaining';

  const handleFinish = () => {
    if (finished) void finishBlock();
    else openFinish();
  };

  const showDeniedBanner = permissionDenied && dismissedId !== block.id;

  return (
    <Screen>
      <View className="flex-1">
        <View className="flex-row items-center justify-between py-1">
          <BrandMark />
          <PressableScale
            haptic
            accessibilityRole="button"
            accessibilityLabel="Edit session label"
            hitSlop={12}
            onPress={() =>
              open('label', {
                value: session?.label ?? '',
                onSave: (label) => void updateLabel(label),
              })
            }
            style={{
              backgroundColor: t.surfaceLowest,
              borderColor: t.outlineVariant,
              borderWidth: 1,
            }}
            className="h-11 w-11 items-center justify-center rounded-full">
            <Icon name="more-horizontal" size={20} color={t.text} />
          </PressableScale>
        </View>

        {showDeniedBanner ? (
          <Banner
            message="Alerts are off, so you won't be notified in the background. You'll still hear the cue if Awhile is open."
            actionLabel="Open settings"
            onAction={() => {
              setDismissedId(block.id);
              void Linking.openSettings().catch(() => undefined);
            }}
          />
        ) : null}

        <View className="flex-row items-center gap-3 pt-8">
          <View
            className="h-8 flex-row items-center gap-2 rounded-full px-3"
            style={{ backgroundColor: t.surfaceVariant }}>
            <View className="h-2 w-2 rounded-full" style={{ backgroundColor: t.brandApricot }} />
            <Text variant="micro" color={t.accent}>
              {stateLabel}
            </Text>
          </View>
          <Text variant="meta" numberOfLines={1}>
            {session?.label || 'Focus session'}
          </Text>
        </View>

        <View className="flex-row items-center justify-center gap-2">
          <View
            className="h-9 flex-row items-center gap-2 rounded-full border px-3"
            style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
            <Icon name="clock" size={15} color={t.accent} />
            <Text variant="micro" color={t.textSecondary}>
              Planned {formatClock(block.plannedMs)}
            </Text>
          </View>
          <View
            className="h-9 flex-row items-center gap-2 rounded-full border px-3"
            style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
            <Icon name="shuffle" size={15} color={t.accentSecondary} />
            <Text variant="micro" color={t.textSecondary}>
              {block.extensionEnabled ? 'Random slices' : 'No extension'}
            </Text>
          </View>
        </View>

        <View className="flex-1 items-center justify-center">
          <View className="relative items-center justify-center">
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: ringSize * 0.92,
                height: ringSize * 0.92,
                borderRadius: ringSize * 0.46,
                backgroundColor: t.secondaryContainer,
                opacity: 0.16,
              }}
            />
            <Animated.View style={ringPopStyle}>
              <TimerRing
                size={ringSize}
                progress={snap.progress}
                phase={ringPhase}
                accessibilityLabel={`${stateLabel} ${text}`}>
                <Animated.View style={[styles.numeralLayer, dimStyle, { gap: 4 }]}>
                  <TimerText value={text} size={ringSize} />
                  <Text variant="meta">{sublabel}</Text>
                </Animated.View>
              </TimerRing>
            </Animated.View>
          </View>
          <Text variant="micro" color={t.textSecondary} className="pt-4">
            Stay a little longer.
          </Text>
        </View>

        <View className="gap-3 pb-10">
          <View
            className="mb-1 h-10 flex-row items-center justify-center gap-2 self-center rounded-full border px-4"
            style={{ backgroundColor: t.accentSoft, borderColor: t.outlineVariant }}>
            <Icon name="star" size={18} color={t.accentSecondary} />
            <Text variant="meta" color={t.textSecondary}>
              {block.extensionEnabled ? 'Surprise on' : 'Surprise off'}
            </Text>
          </View>
          <Button
            label={paused ? 'Resume' : 'Pause'}
            icon={paused ? 'play' : 'pause'}
            onPress={() => void (paused ? resumeBlock() : pauseBlock())}
          />
          <Button label="Finish" variant="text" style={{ height: 48 }} onPress={handleFinish} />
        </View>
      </View>
    </Screen>
  );
}
