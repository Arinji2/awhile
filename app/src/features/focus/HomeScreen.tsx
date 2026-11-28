import { useEffect, useMemo, useRef, useState } from 'react';
import { Share, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { assessBurnout } from '@/core/burnout';
import { DURATION_PRESETS_MIN, LABEL_MAX_LENGTH, MS } from '@/core/constants';
import { effectiveLevel } from '@/core/extension';
import { formatClock, formatDuration } from '@/core/format';
import { dailySummaries } from '@/core/stats';
import { dayKey } from '@/core/time';
import { startBlock } from '@/controller/focusController';
import { createAndStartSharedRoom, joinSharedRoom } from '@/shared/controller';
import { tap } from '@/services/haptics';
import { useBlocks, useBreaks, usePrefs, useProfile, useSessions } from '@/store/selectors';
import { useSheet } from '@/store/sheetStore';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { EASE_OUT, SPRING_PRESS } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Banner } from '@/ui/Banner';
import { BrandMark } from '@/ui/BrandMark';
import { Button } from '@/ui/Button';
import { Chip } from '@/ui/Chip';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TimerRing } from '@/ui/TimerRing';
import { TimerText } from '@/ui/TimerText';
import { useKeyboardHeight } from '@/ui/useKeyboardHeight';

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
  const [joinValue, setJoinValue] = useState('');
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [sharedError, setSharedError] = useState<string | null>(null);
  const [sharedBusy, setSharedBusy] = useState(false);
  const pulse = useSharedValue(0);
  const sweep = useSharedValue(0);
  const surpriseProgress = useSharedValue(prefs.extensionEnabled ? 1 : 0);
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

  useEffect(() => {
    const target = prefs.extensionEnabled ? 1 : 0;
    surpriseProgress.value = reduced
      ? target
      : withSpring(target, { ...SPRING_PRESS, damping: 20, stiffness: 280 });
  }, [prefs.extensionEnabled, reduced, surpriseProgress]);

  const surpriseTrackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      surpriseProgress.value,
      [0, 1],
      [t.surfaceHighest, t.primaryFill]
    ),
  }));
  const surpriseThumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: surpriseProgress.value * 20 }],
  }));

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

  const startShared = async () => {
    setSharedBusy(true);
    setSharedError(null);
    try {
      const url = await createAndStartSharedRoom({ durationMin: duration, label: draftLabel });
      setSharedUrl(url);
      await Share.share({ message: url, url });
    } catch (error) {
      setSharedError(error instanceof Error ? error.message : 'Could not create a shared timer.');
    } finally {
      setSharedBusy(false);
    }
  };

  const join = async () => {
    setSharedBusy(true);
    setSharedError(null);
    try {
      const room = await joinSharedRoom(joinValue, draftLabel || 'Shared focus');
      if (room.status === 'waiting')
        setSharedError('Joined. The host has not started the timer yet.');
      setJoinValue('');
    } catch (error) {
      setSharedError(error instanceof Error ? error.message : 'Could not join that timer.');
    } finally {
      setSharedBusy(false);
    }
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

            <PressableScale
              haptic
              accessibilityRole="switch"
              accessibilityLabel="Surprise Extension"
              accessibilityHint={extensionSublabel}
              accessibilityState={{ checked: prefs.extensionEnabled }}
              onPress={() =>
                useAppStore.getState().patchPrefs({ extensionEnabled: !prefs.extensionEnabled })
              }
              style={{
                backgroundColor: t.surfaceLowest,
                borderColor: t.outlineVariant,
                borderWidth: 1,
              }}
              className="min-h-14 flex-row items-center gap-3 rounded-2xl px-4 py-3">
              <View
                className="h-9 w-9 items-center justify-center rounded-full"
                style={{
                  backgroundColor: t.isDark ? 'rgba(155, 59, 0, 0.25)' : 'rgba(253, 132, 74, 0.25)',
                }}>
                <Icon name="star" size={18} color={t.accentSecondary} />
              </View>
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center gap-1.5">
                  <Text variant="label">Surprise Extension</Text>
                  <PressableScale
                    haptic
                    accessibilityRole="button"
                    accessibilityLabel="About Surprise Extension"
                    hitSlop={12}
                    onPress={() => open('extensionInfo', {})}>
                    <Icon name="info" size={16} color={t.outline} />
                  </PressableScale>
                </View>
                <Text
                  variant="meta"
                  color={prefs.extensionEnabled ? t.accentSecondary : t.textSecondary}>
                  {extensionSublabel}
                </Text>
              </View>
              <Animated.View
                style={[
                  surpriseTrackStyle,
                  {
                    height: 32,
                    width: 52,
                    justifyContent: 'center',
                    borderRadius: 999,
                    paddingHorizontal: 4,
                  },
                ]}>
                <Animated.View
                  style={[
                    surpriseThumbStyle,
                    { height: 24, width: 24, borderRadius: 999, backgroundColor: t.onAccent },
                  ]}
                />
              </Animated.View>
            </PressableScale>

            <View
              className="gap-3 rounded-2xl p-4"
              style={{
                backgroundColor: t.surfaceLowest,
                borderColor: t.outlineVariant,
                borderWidth: 1,
              }}>
              <Text variant="label">Focus together</Text>
              <Text variant="meta">Start one timer for everyone, or join with a link.</Text>
              <Button
                label="Start shared timer"
                icon="share"
                loading={sharedBusy}
                onPress={startShared}
              />
              <View className="flex-row items-center gap-2">
                <TextInput
                  value={joinValue}
                  onChangeText={setJoinValue}
                  placeholder="Paste invite URL"
                  placeholderTextColor={t.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={{
                    flex: 1,
                    backgroundColor: t.surfaceVariant,
                    borderColor: t.outlineVariant,
                    color: t.text,
                    borderWidth: 1,
                  }}
                  className="h-12 rounded-2xl px-3"
                />
                <Button
                  label="Join"
                  variant="secondary"
                  disabled={!joinValue.trim()}
                  loading={sharedBusy}
                  onPress={join}
                />
              </View>
              {sharedUrl ? (
                <View className="items-center gap-2 pt-2">
                  <QRCode
                    value={sharedUrl}
                    size={144}
                    color={t.text}
                    backgroundColor={t.surfaceLowest}
                  />
                  <Text variant="meta" selectable>
                    {sharedUrl}
                  </Text>
                </View>
              ) : null}
              {sharedError ? <Banner message={sharedError} tone="info" /> : null}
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
