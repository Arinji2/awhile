import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { assessBurnout } from '@/core/burnout';
import { DURATION_PRESETS_MIN, LABEL_MAX_LENGTH, MS } from '@/core/constants';
import { effectiveLevel } from '@/core/extension';
import { formatClock, formatDuration } from '@/core/format';
import { dailySummaries } from '@/core/stats';
import { dayKey } from '@/core/time';
import { startBlock } from '@/controller/focusController';
import { tap } from '@/services/haptics';
import { useBlocks, useBreaks, usePrefs, useProfile, useSessions } from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { EASE_OUT } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Banner } from '@/ui/Banner';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerRing } from '@/ui/TimerRing';
import { TimerText } from '@/ui/TimerText';
import { ToggleRow } from '@/ui/ToggleRow';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';

function BrandMark() {
  const { t } = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <Svg width={24} height={24} viewBox="0 0 28 28" fill="none">
        <Path
          d="M23.5 14A9.5 9.5 0 1 1 18.2 5.45"
          stroke={t.accent}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        <Circle cx={22} cy={9} r={2.5} fill={t.brandApricot} />
      </Svg>
      <Text variant="heading">awhile</Text>
    </View>
  );
}

export function HomeScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const prefs = usePrefs();
  const blocks = useBlocks();
  const breaks = useBreaks();
  const sessions = useSessions();
  const profile = useProfile();
  const { width, height } = useWindowDimensions();
  const draftLabel = useUiStore((state) => state.draftLabel);
  const duration = useUiStore((state) => state.draftDurationMin);
  const setDraftLabel = useUiStore((state) => state.setDraftLabel);
  const setDraftDuration = useUiStore((state) => state.setDraftDuration);
  const keyboard = useKeyboardHeight();
  const { open } = useSheet();
  const [now, setNow] = useState(() => Date.now());
  const pulse = useSharedValue(0);
  const sweep = useSharedValue(0);
  const firstRender = useRef(true);
  const lastDuration = useRef(duration);

  const ringSize = Math.min(width * 0.62, height * 0.3);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    pulse.value = reduced
      ? 0
      : withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 70 }));
    if (lastDuration.current !== duration) {
      lastDuration.current = duration;
      tap();
    }
  }, [duration, reduced, pulse]);

  useEffect(() => {
    sweep.value = reduced ? 1 : withTiming(1, { duration: 400, easing: EASE_OUT });
  }, [duration, ringSize, reduced, sweep]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: 1 - pulse.value * 0.2,
    transform: [{ scale: 1 + pulse.value * 0.04 }],
  }));

  const extensionSublabel = prefs.extensionEnabled ? 'Surprise on' : 'Surprise off';

  const todayMs = useMemo(
    () => dailySummaries(blocks, sessions).get(dayKey(now))?.focusMs ?? 0,
    [blocks, sessions, now]
  );

  const burnout = useMemo(
    () =>
      assessBurnout({
        now,
        level: effectiveLevel(profile, prefs.extensionLevel),
        enabled: prefs.burnoutGuard,
        blocks,
        breaks,
        sessions,
        activeSessionId: null,
        profile,
      }),
    [now, profile, prefs.extensionLevel, prefs.burnoutGuard, blocks, breaks, sessions]
  );
  const burnoutMessage =
    burnout.level === 'cooldown'
      ? 'Heavy stretch today — this block will end at your planned time.'
      : burnout.level === 'high'
        ? 'Long focus streak today — pacing will stay light.'
        : null;

  const start = () => {
    void startBlock({ durationMin: duration, label: draftLabel, continueSession: false });
  };

  const openCustomDuration = () => {
    open('customDuration', {
      value: duration,
      onSet: setDraftDuration,
      onSetStart: (minutes) => {
        setDraftDuration(minutes);
        void startBlock({ durationMin: minutes, label: draftLabel, continueSession: false });
      },
    });
  };

  const customSelected = !DURATION_PRESETS_MIN.some((minutes) => minutes === duration);

  return (
    <Screen padded={false} edges={['top']}>
      <View className="flex-1">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 20,
            paddingTop: 32,
            paddingBottom: keyboard > 0 ? keyboard + 16 : 16,
          }}>
          <View className="gap-5 pb-3">
            <View className="flex-row items-center justify-between">
              <BrandMark />
              {todayMs > 0 ? (
                <Text variant="meta">Today · {formatDuration(todayMs)} tracked</Text>
              ) : (
                <View className="w-10" />
              )}
            </View>

            {prefs.extensionEnabled && burnoutMessage ? (
              <Banner message={burnoutMessage} tone="warn" />
            ) : null}

            <View className="gap-3">
              <Text variant="title">What would you like to focus on?</Text>
              <TextInput
                value={draftLabel}
                onChangeText={setDraftLabel}
                placeholder="Biology, project work…"
                placeholderTextColor={t.textSecondary}
                maxLength={LABEL_MAX_LENGTH}
                returnKeyType="done"
                accessibilityLabel="Session focus label"
                style={{
                  backgroundColor: t.surfaceLowest,
                  borderColor: t.outlineVariant,
                  color: t.text,
                  borderWidth: 1,
                }}
                className="h-12 rounded-2xl px-4 text-base"
              />
            </View>

            <View className="items-center py-2">
              <TimerRing
                size={ringSize}
                progress={sweep}
                phase="idle"
                accessibilityLabel={`Planned time ${formatClock(duration * MS.minute)}`}>
                <PressableScale
                  haptic
                  accessibilityRole="button"
                  accessibilityLabel={`Change duration, ${formatClock(duration * MS.minute)}`}
                  onPress={openCustomDuration}
                  style={{ width: '100%' }}>
                  <Animated.View
                    style={[pulseStyle, { width: '100%', alignItems: 'center', gap: 4 }]}>
                    <TimerText value={formatClock(duration * MS.minute)} size={ringSize} />
                    <Text variant="meta">Tap to adjust</Text>
                  </Animated.View>
                </PressableScale>
              </TimerRing>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
              {DURATION_PRESETS_MIN.map((minutes) => (
                <Chip
                  key={minutes}
                  label={String(minutes)}
                  selected={duration === minutes}
                  onPress={() => setDraftDuration(minutes)}
                />
              ))}
              <Chip
                label={customSelected ? `${duration} min` : 'Custom'}
                selected={customSelected}
                onPress={openCustomDuration}
              />
            </ScrollView>

            <View className="flex-row items-center gap-3">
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
                onPress={() => open('extensionInfo', {})}
                style={{
                  backgroundColor: t.surfaceLowest,
                  borderColor: t.outlineVariant,
                  borderWidth: 1,
                }}
                className="h-9 w-9 items-center justify-center rounded-full">
                <Icon name="info" size={17} color={t.outline} />
              </PressableScale>
            </View>
          </View>
        </ScrollView>

        <View
          style={{
            backgroundColor: t.background,
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: keyboard > 0 ? keyboard + 16 : 16,
          }}>
          <Button label="Start focus" onPress={start} />
        </View>
      </View>
    </Screen>
  );
}
