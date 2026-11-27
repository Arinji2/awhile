import { useEffect, useMemo, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { DURATION_PRESETS_MIN, LABEL_MAX_LENGTH, MS } from '@/core/constants';
import { formatClock, formatDuration } from '@/core/format';
import { computeCeilingMin } from '@/core/extension';
import { dailySummaries } from '@/core/stats';
import { dayKey, formatClockTime, nextOccurrence } from '@/core/time';
import { startBlock } from '@/controller/focusController';
import { useBlocks, usePrefs, useSessions } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerRing } from '@/ui/TimerRing';
import { ToggleRow } from '@/ui/ToggleRow';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';
import { CustomDurationSheet } from './CustomDurationSheet';
import { ExtensionInfoSheet } from './ExtensionInfoSheet';

export function HomeScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const prefs = usePrefs();
  const blocks = useBlocks();
  const sessions = useSessions();
  const draftLabel = useUiStore((state) => state.draftLabel);
  const duration = useUiStore((state) => state.draftDurationMin);
  const setDraftLabel = useUiStore((state) => state.setDraftLabel);
  const setDraftDuration = useUiStore((state) => state.setDraftDuration);
  const keyboard = useKeyboardHeight();
  const [customOpen, setCustomOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [now, setNow] = useState(0);
  const pulse = useSharedValue(0);
  const firstRender = useRef(true);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    pulse.value = reduced
      ? 0
      : withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 70 }));
  }, [duration, reduced, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: 1 - pulse.value * 0.2,
    transform: [{ scale: 1 + pulse.value * 0.04 }],
  }));

  const hardStopAt =
    prefs.hardStop.mode === 'time' && now > 0
      ? nextOccurrence(prefs.hardStop.minutesOfDay, now)
      : null;
  const ceilingMin = computeCeilingMin({
    plannedMs: duration * MS.minute,
    userCapMin: prefs.extensionCapMin,
    hardStop: prefs.hardStop,
    hardStopAt,
    startedAt: now,
  });

  const extensionSublabel =
    prefs.hardStop.mode === 'noExtend'
      ? 'Ends at planned time'
      : !prefs.extensionEnabled
        ? 'Off'
        : `On · up to ${ceilingMin} min${
            prefs.hardStop.mode === 'time'
              ? ` · hard stop ${formatClockTime(prefs.hardStop.minutesOfDay)}`
              : ''
          }`;

  const todayMs = useMemo(
    () => (now === 0 ? 0 : (dailySummaries(blocks, sessions).get(dayKey(now))?.focusMs ?? 0)),
    [blocks, sessions, now]
  );

  const start = () => {
    void startBlock({ durationMin: duration, label: draftLabel, continueSession: false });
  };

  return (
    <Screen scroll contentContainerStyle={{ paddingBottom: keyboard > 0 ? keyboard + 16 : 16 }}>
      <View className="gap-6 pb-4">
        <Text
          variant="label"
          className="text-[22px]"
          style={{ letterSpacing: -0.5, color: t.text }}
          accessibilityRole="header">
          awhile
        </Text>

        <View className="gap-4">
          <Text variant="title">What would you like to focus on?</Text>
          <TextInput
            value={draftLabel}
            onChangeText={setDraftLabel}
            placeholder="Biology, project work…"
            placeholderTextColor={t.textSecondary}
            maxLength={LABEL_MAX_LENGTH}
            returnKeyType="done"
            accessibilityLabel="Focus label"
            style={{ backgroundColor: t.surfaceSubtle, color: t.text }}
            className="h-[52px] rounded-2xl px-4 text-base"
          />
        </View>

        <View className="items-center py-2">
          <TimerRing
            size={232}
            progress={0}
            phase="idle"
            accessibilityLabel={`Planned time ${formatClock(duration * MS.minute)}`}>
            <Animated.View style={pulseStyle}>
              <Text variant="timer" numeric adjustsFontSizeToFit>
                {formatClock(duration * MS.minute)}
              </Text>
            </Animated.View>
          </TimerRing>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {DURATION_PRESETS_MIN.map((minutes) => (
            <Chip
              key={minutes}
              label={String(minutes)}
              selected={duration === minutes}
              onPress={() => setDraftDuration(minutes)}
            />
          ))}
          <Chip
            label={
              DURATION_PRESETS_MIN.some((minutes) => minutes === duration)
                ? 'Custom'
                : `${duration} min`
            }
            selected={!DURATION_PRESETS_MIN.some((minutes) => minutes === duration)}
            onPress={() => setCustomOpen(true)}
          />
        </View>

        <View className="gap-1">
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <ToggleRow
                label="Surprise Extension"
                sublabel={extensionSublabel}
                value={prefs.extensionEnabled}
                onValueChange={(value) =>
                  useAppStore.getState().patchPrefs({ extensionEnabled: value })
                }
              />
            </View>
            <PressableScale
              haptic
              accessibilityRole="button"
              accessibilityLabel="About Surprise Extension"
              hitSlop={12}
              onPress={() => setInfoOpen(true)}
              className="h-12 w-12 items-center justify-center rounded-full">
              <Icon name="info" size={20} color={t.textSecondary} />
            </PressableScale>
          </View>
        </View>

        <Button label="Start focus" onPress={start} />

        {todayMs > 0 ? (
          <Text variant="meta" className="text-center">
            Today · {formatDuration(todayMs)} tracked
          </Text>
        ) : null}
      </View>

      <CustomDurationSheet
        visible={customOpen}
        value={duration}
        onClose={() => setCustomOpen(false)}
        onSet={(minutes) => {
          setDraftDuration(minutes);
          setCustomOpen(false);
        }}
      />
      <ExtensionInfoSheet
        visible={infoOpen}
        ceilingMin={ceilingMin}
        onClose={() => setInfoOpen(false)}
      />
    </Screen>
  );
}
