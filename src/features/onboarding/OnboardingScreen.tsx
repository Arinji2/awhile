import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ThemeChoice } from '@/core/types';
import { ensurePermission } from '@/services/notifications';
import { usePrefs } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { TOKENS } from '@/theme/tokens';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

type IconName = ComponentProps<typeof Icon>['name'];

const PAGE_COUNT = 2;
const THEMES: readonly { key: ThemeChoice; label: string; icon: IconName }[] = [
  { key: 'system', label: 'System', icon: 'monitor' },
  { key: 'light', label: 'Light', icon: 'sun' },
  { key: 'dark', label: 'Dark', icon: 'moon' },
  { key: 'colorful', label: 'Colorful', icon: 'star' },
];
const THEME_ROWS = [THEMES.slice(0, 2), THEMES.slice(2, 4)];

function Brand() {
  const { t } = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <View
        className="h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: t.accentSoft }}>
        <Icon name="clock" size={17} color={t.accent} />
      </View>
      <Text variant="label" color={t.accent}>
        awhile
      </Text>
    </View>
  );
}

function SectionLabel({ children }: { children: string }) {
  const { t } = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <View style={{ width: 16, height: 1, backgroundColor: t.accent }} />
      <Text variant="micro" color={t.textSecondary} style={{ letterSpacing: 1.4 }}>
        {children}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: t.border }} />
    </View>
  );
}

function Divider() {
  const { t } = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border }} className="my-1" />;
}

function HeroGraphic() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const breathe = useSharedValue(1);
  const float = useSharedValue(0);
  const orbit = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(breathe);
      cancelAnimation(float);
      cancelAnimation(orbit);
      breathe.value = 1;
      float.value = 0;
      orbit.value = 0;
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    breathe.value = withRepeat(withTiming(1.03, { duration: 1600, easing: ease }), -1, true);
    float.value = withRepeat(withTiming(5, { duration: 1900, easing: ease }), -1, true);
    orbit.value = withRepeat(withTiming(360, { duration: 24000, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(breathe);
      cancelAnimation(float);
      cancelAnimation(orbit);
    };
  }, [reduced, breathe, float, orbit]);

  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));
  const plusStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -float.value }] }));
  const shieldStyle = useAnimatedStyle(() => ({ transform: [{ translateY: float.value }] }));
  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value}deg` }] }));

  return (
    <View style={{ width: 200, height: 126, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        pointerEvents="none"
        style={[
          orbitStyle,
          {
            position: 'absolute',
            width: 150,
            height: 150,
            borderRadius: 75,
            borderWidth: 1,
            borderColor: t.border,
          },
        ]}>
        <View
          style={{
            position: 'absolute',
            top: -3,
            left: 72,
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: t.accent,
          }}
        />
      </Animated.View>

      <Animated.View
        style={[
          ringStyle,
          {
            width: 104,
            height: 104,
            borderRadius: 52,
            backgroundColor: t.surface,
            borderColor: t.border,
            borderWidth: 9,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}>
        <Icon name="clock" size={38} color={t.accent} />
      </Animated.View>

      <Animated.View
        style={[
          plusStyle,
          {
            position: 'absolute',
            top: 0,
            right: 14,
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: t.accentSoft,
            borderColor: t.accent,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}>
        <Icon name="plus-circle" size={20} color={t.accent} />
      </Animated.View>

      <View
        style={{
          position: 'absolute',
          top: 42,
          right: 0,
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: t.accentSoft,
          borderColor: t.accent,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="shuffle" size={17} color={t.accent} />
      </View>

      <Animated.View
        style={[
          shieldStyle,
          {
            position: 'absolute',
            bottom: 0,
            left: 14,
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: t.surfaceSubtle,
            borderColor: t.border,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}>
        <Icon name="shield" size={19} color={t.textSecondary} />
      </Animated.View>

      <View style={{ position: 'absolute', top: 2, left: 12 }}>
        <Icon name="star" size={14} color={t.accent} />
      </View>
    </View>
  );
}

function FlowStep({ icon, title, caption }: { icon: IconName; title: string; caption: string }) {
  const { t } = useTheme();
  return (
    <View className="flex-1 items-center gap-2 py-1">
      <View
        className="h-9 w-9 items-center justify-center rounded-full"
        style={{ backgroundColor: t.accentSoft }}>
        <Icon name={icon} size={17} color={t.accent} />
      </View>
      <Text variant="meta" className="text-center" numberOfLines={1}>
        {title}
      </Text>
      <Text variant="micro" color={t.textSecondary} className="text-center" numberOfLines={2}>
        {caption}
      </Text>
    </View>
  );
}

function GuardCard({ icon, title, caption }: { icon: IconName; title: string; caption: string }) {
  const { t } = useTheme();
  return (
    <View
      className="flex-1 gap-2 rounded-2xl p-3"
      style={{
        minHeight: 78,
        backgroundColor: t.surface,
        borderColor: t.border,
        borderWidth: 1,
      }}>
      <View className="flex-row items-center gap-1">
        <Icon name={icon} size={15} color={t.accent} />
        <Text variant="meta" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={{ height: 1, backgroundColor: t.border }} />
      <Text variant="micro" color={t.textSecondary} numberOfLines={2}>
        {caption}
      </Text>
    </View>
  );
}

function ThemePreview({ choice }: { choice: ThemeChoice }) {
  const tokens = TOKENS[choice === 'system' ? 'light' : choice];
  return (
    <View
      style={{
        width: 78,
        height: 48,
        borderRadius: 10,
        backgroundColor: tokens.background,
        borderColor: tokens.border,
        borderWidth: 1,
        padding: 6,
      }}>
      <View
        style={{
          height: 5,
          width: 26,
          borderRadius: 3,
          backgroundColor: tokens.text,
          opacity: 0.45,
        }}
      />
      <View
        style={{
          marginTop: 5,
          width: 22,
          height: 22,
          borderRadius: 11,
          borderColor: tokens.accent,
          borderWidth: 3,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: 6,
          bottom: 6,
          width: 26,
          height: 7,
          borderRadius: 4,
          backgroundColor: tokens.accent,
        }}
      />
    </View>
  );
}

export function OnboardingScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const prefs = usePrefs();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollX = useSharedValue(0);
  const currentPage = useSharedValue(0);

  const enter = (delay: number) => (reduced ? undefined : FadeInDown.delay(delay).duration(300));

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
      const next = Math.max(0, Math.min(PAGE_COUNT - 1, Math.round(event.contentOffset.x / width)));
      if (next !== currentPage.value) {
        currentPage.value = next;
        scheduleOnRN(setPage, next);
      }
    },
  });

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(PAGE_COUNT - 1, next));
    currentPage.value = clamped;
    setPage(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: !reduced });
  };

  const finish = async () => {
    setFinishing(true);
    await ensurePermission();
    useAppStore.getState().patchPrefs({ onboarded: true });
    useUiStore.getState().setTab('focus');
  };

  const dotStyle = (index: number) => ({
    width: index === page ? 20 : 8,
    backgroundColor: index === page ? t.accent : t.border,
  });

  return (
    <Screen padded={false}>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        className="flex-1">
        <View style={{ width }} className="flex-1 gap-3 px-6 pb-8 pt-10">
          <Animated.View entering={enter(0)}>
            <Brand />
          </Animated.View>
          <Animated.View entering={enter(60)}>
            <HeroGraphic />
          </Animated.View>
          <Animated.View entering={enter(120)} className="gap-2">
            <Text variant="heading">Focus now. A little longer later.</Text>
            <Text variant="meta" color={t.textSecondary} style={{ lineHeight: 19 }}>
              Awhile is a personal timer. Each block secretly picks a random amount of extra time —
              you can&apos;t see it, and nothing happens at your planned end.
            </Text>
            <Text variant="meta" color={t.textSecondary} style={{ lineHeight: 19 }}>
              Only the final total is revealed when the block finishes.
            </Text>
          </Animated.View>
          <Divider />
          <Animated.View entering={enter(180)} className="gap-3">
            <SectionLabel>How it works</SectionLabel>
            <View className="flex-row items-start gap-1">
              <FlowStep icon="clock" title="Pick a time" caption="15, 25, 45…" />
              <View className="pt-3">
                <Icon name="chevron-right" size={14} color={t.border} />
              </View>
              <FlowStep icon="shuffle" title="Random & hidden" caption="Never the same twice" />
              <View className="pt-3">
                <Icon name="chevron-right" size={14} color={t.border} />
              </View>
              <FlowStep icon="check" title="See the total" caption="At the end" />
            </View>
          </Animated.View>
          <Divider />
          <Animated.View entering={enter(240)} className="gap-3">
            <SectionLabel>Guardrails</SectionLabel>
            <View className="flex-row gap-2">
              <GuardCard icon="shield" title="Capped" caption="A firm max per level" />
              <GuardCard icon="heart" title="Adapts" caption="Learns from your ratings" />
              <GuardCard icon="lock" title="Private" caption="Stays on this device" />
            </View>
          </Animated.View>
        </View>

        <View style={{ width }} className="flex-1 gap-3 px-6 pb-8 pt-10">
          <Animated.View entering={enter(0)}>
            <Brand />
          </Animated.View>
          <Animated.View entering={enter(60)} className="gap-2">
            <Text variant="heading">Pick a look.</Text>
            <Text variant="meta" color={t.textSecondary}>
              Choose how Awhile feels. Change it any time in Settings.
            </Text>
          </Animated.View>
          <Divider />
          <Animated.View entering={enter(100)}>
            <SectionLabel>Appearance</SectionLabel>
          </Animated.View>
          <View className="gap-3">
            {THEME_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} className="flex-row gap-3">
                {row.map((item, index) => {
                  const selected = prefs.theme === item.key;
                  return (
                    <Animated.View
                      key={item.key}
                      entering={enter(120 + (rowIndex * 2 + index) * 60)}
                      className="flex-1">
                      <PressableScale
                        haptic
                        accessibilityRole="radio"
                        accessibilityLabel={item.label}
                        accessibilityState={{ selected }}
                        onPress={() => useAppStore.getState().patchPrefs({ theme: item.key })}
                        style={{
                          backgroundColor: selected ? t.accentSoft : t.surface,
                          borderColor: selected ? t.accent : t.border,
                          borderWidth: 1,
                        }}
                        className="min-h-28 items-center justify-center gap-3 rounded-2xl px-4 py-4">
                        {selected ? (
                          <View className="absolute right-2 top-2">
                            <Icon name="check" size={16} color={t.accent} />
                          </View>
                        ) : null}
                        <ThemePreview choice={item.key} />
                        <View className="flex-row items-center gap-1">
                          <Icon
                            name={item.icon}
                            size={13}
                            color={selected ? t.accent : t.textSecondary}
                          />
                          <Text variant="meta" color={selected ? t.accent : t.text}>
                            {item.label}
                          </Text>
                        </View>
                      </PressableScale>
                    </Animated.View>
                  );
                })}
              </View>
            ))}
          </View>
          <Animated.View
            entering={enter(380)}
            className="mt-auto flex-row items-center gap-3 rounded-2xl p-4"
            style={{ backgroundColor: t.surfaceSubtle, borderColor: t.border, borderWidth: 1 }}>
            <Icon name="lock" size={18} color={t.accent} />
            <Text variant="meta" color={t.textSecondary} numberOfLines={2}>
              No account. No analytics. Just your timer.
            </Text>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      <View className="gap-5 px-6 pb-6 pt-3">
        <View className="h-2 flex-row items-center justify-center gap-2">
          {Array.from({ length: PAGE_COUNT }, (_, index) => (
            <View key={index} className="h-2 rounded-full" style={dotStyle(index)} />
          ))}
        </View>
        {page === 0 ? (
          <Button label="Continue" onPress={() => goTo(1)} />
        ) : (
          <Button
            label="Start my first block"
            loading={finishing}
            onPress={() => {
              void finish();
            }}
          />
        )}
      </View>
    </Screen>
  );
}
