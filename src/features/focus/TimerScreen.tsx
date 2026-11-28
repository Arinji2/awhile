import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { useBackHandler } from '@/app/useBackHandler';
import { formatClock, formatOvertime } from '@/core/format';
import { snapshot } from '@/core/timer';
import { finishBlock, pauseBlock, resumeBlock, updateLabel } from '@/controller/focusController';
import { getPermissionStatus } from '@/services/notifications';
import { useActiveBlock, usePrefs, useRuntime, useSession } from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Banner } from '@/ui/Banner';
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
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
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
  const overtime = snap?.phase === 'overtime';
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

  const ringPhase: RingPhase = paused ? 'paused' : overtime ? 'overtime' : 'focus';
  const display = formatClock(Math.ceil(snap.remainingMs / 1000));
  const text = overtime ? formatOvertime(snap.overtimeMs) : display;
  const numeralPhase = overtime ? 'overtime' : 'focus';
  const ringSize = 248;
  const stateLabel = paused ? 'PAUSED' : overtime ? 'OVERTIME' : 'FOCUS';
  const sublabel = paused ? 'Paused' : overtime ? 'Your focus is still going' : 'Time remaining';

  const handleFinish = () => {
    if (overtime || finished) void finishBlock();
    else openFinish();
  };

  const showDeniedBanner = permissionDenied && dismissedId !== block.id;

  return (
    <Screen>
      <View className="flex-1">
        <View className="flex-row items-center justify-between py-1">
          <View className="w-12" />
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
            style={{ backgroundColor: t.surfaceSubtle }}
            className="h-12 w-12 items-center justify-center rounded-full">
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

        <View className="items-center gap-2 pt-5">
          <Text variant="micro" color={t.accent} uppercase>
            {stateLabel}
          </Text>
          <Text variant="meta" numberOfLines={1}>
            {session?.label || 'Focus session'}
          </Text>
        </View>

        <View className="flex-1 items-center justify-center">
          <Animated.View style={ringPopStyle}>
            <TimerRing
              size={ringSize}
              progress={snap.progress}
              phase={ringPhase}
              accessibilityLabel={`${stateLabel} ${text}`}>
              <Animated.View style={[styles.numeralLayer, dimStyle]}>
                <Animated.View
                  key={numeralPhase}
                  entering={reduced ? undefined : FadeIn.duration(200)}
                  exiting={reduced ? undefined : FadeOut.duration(200)}
                  style={styles.numeralLayer}>
                  <TimerText value={text} size={ringSize} />
                </Animated.View>
              </Animated.View>
            </TimerRing>
          </Animated.View>
          <Text variant="meta" className="mt-4">
            {sublabel}
          </Text>
        </View>

        <View className="gap-3 pb-2">
          <Button
            label={paused ? 'Resume' : 'Pause'}
            onPress={() => void (paused ? resumeBlock() : pauseBlock())}
          />
          <Button label="Finish" variant="outline" onPress={handleFinish} />
          {!overtime && !finished ? (
            <Text variant="meta" className="text-center">
              {block.extensionEnabled ? 'Surprise on' : 'Surprise off'}
            </Text>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
