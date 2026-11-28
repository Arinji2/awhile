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
import Svg, { Circle, Path } from 'react-native-svg';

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

function BrandMark({ size = 24 }: { size?: number }) {
  const { t } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Path
        d="M23.5 14A9.5 9.5 0 1 1 18.2 5.45"
        stroke={t.accent}
        strokeWidth={3.2}
        strokeLinecap="round"
      />
      <Circle cx={22} cy={9} r={2.5} fill={t.brandApricot} />
    </Svg>
  );
}

function SectionLabel({ children }: { children: string }) {
  const { t } = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: t.accent }} />
      <Text variant="micro" uppercase color={t.accent}>
        {children}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: t.outlineVariant }} />
    </View>
  );
}

function FloatingChip({
  label,
  top,
  left,
  delay,
  apricot = false,
}: {
  label: string;
  top: number;
  left: number;
  delay: number;
  apricot?: boolean;
}) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const float = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(float);
      float.value = 0;
      return;
    }
    float.value = withRepeat(
      withTiming(5, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => cancelAnimation(float);
  }, [reduced, float, delay]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -float.value }] }));

  return (
    <Animated.View
      style={[
        style,
        {
          position: 'absolute',
          top,
          left,
          height: 26,
          borderRadius: 13,
          backgroundColor: apricot ? t.secondaryContainer : t.surfaceVariant,
          borderColor: apricot ? t.outlineVariant : t.outlineVariant,
          borderWidth: 1,
          paddingHorizontal: 10,
          justifyContent: 'center',
        },
      ]}>
      <Text variant="micro" color={apricot ? t.onSecondaryContainer : t.accent}>
        {label}
      </Text>
    </Animated.View>
  );
}

function IntroHero() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const orbit = useSharedValue(0);
  const breathe = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(orbit);
      cancelAnimation(breathe);
      orbit.value = 0;
      breathe.value = 1;
      return;
    }
    orbit.value = withRepeat(withTiming(360, { duration: 14_000, easing: Easing.linear }), -1);
    breathe.value = withRepeat(
      withTiming(1.05, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(orbit);
      cancelAnimation(breathe);
    };
  }, [reduced, orbit, breathe]);

  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value}deg` }] }));
  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));

  return (
    <View
      className="w-full items-center justify-center rounded-3xl border py-5"
      style={{
        height: 148,
        backgroundColor: t.surfaceLow,
        borderColor: t.outlineVariant,
        overflow: 'hidden',
      }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -32,
          right: -32,
          width: 128,
          height: 128,
          borderRadius: 64,
          backgroundColor: t.secondaryContainer,
          opacity: 0.2,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: -32,
          left: -32,
          width: 128,
          height: 128,
          borderRadius: 64,
          backgroundColor: t.surfaceVariant,
          opacity: 0.5,
        }}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          orbitStyle,
          {
            position: 'absolute',
            width: 120,
            height: 120,
            borderRadius: 60,
            borderWidth: 1,
            borderColor: t.outlineVariant,
          },
        ]}>
        <View
          style={{
            position: 'absolute',
            top: -3,
            left: 58,
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: t.brandApricot,
          }}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          coreStyle,
          {
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: t.surfaceLowest,
            borderColor: t.outlineVariant,
            borderWidth: 1,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}>
        <Svg width={72} height={72} viewBox="0 0 72 72" fill="none">
          <Circle cx={36} cy={36} r={28} stroke={t.surfaceVariant} strokeWidth={4} />
          <Path
            d="M55.5 36A19.5 19.5 0 1 1 44.5 18.1"
            stroke={t.accent}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Circle cx={52.5} cy={25.5} r={3} fill={t.brandApricot} />
        </Svg>
        <Text variant="mono" style={{ position: 'absolute', fontSize: 13 }}>
          25:00
        </Text>
      </Animated.View>
      <FloatingChip label="+5s?" top={16} left={20} delay={0} apricot />
      <FloatingChip label="No buzz" top={100} left={188} delay={800} />
      <FloatingChip label="Local" top={104} left={24} delay={1400} />
    </View>
  );
}

function BlockStep({
  icon,
  value,
  caption,
  tone,
}: {
  icon: IconName;
  value: string;
  caption: string;
  tone: 'neutral' | 'surprise' | 'reveal';
}) {
  const { t } = useTheme();
  const background =
    tone === 'surprise'
      ? t.secondaryContainer
      : tone === 'reveal'
        ? t.surfaceVariant
        : t.surfaceLow;
  const color = tone === 'surprise' ? t.onSecondaryContainer : t.accent;
  return (
    <View
      className="flex-1 items-center gap-1 rounded-2xl p-2"
      style={{ backgroundColor: background, borderColor: t.outlineVariant, borderWidth: 1 }}>
      <Icon name={icon} size={18} color={color} />
      <Text variant="mono" color={t.text}>
        {value}
      </Text>
      <Text variant="micro" color={t.textSecondary}>
        {caption}
      </Text>
    </View>
  );
}

function GuardRail({
  icon,
  label,
  caption,
  bars,
  warm = false,
}: {
  icon: IconName;
  label: string;
  caption: string;
  bars: number[];
  warm?: boolean;
}) {
  const { t } = useTheme();
  return (
    <View
      className="flex-1 gap-2 rounded-3xl border p-3"
      style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
      <View className="flex-row items-center gap-2">
        <Icon name={icon} size={18} color={warm ? t.accentSecondary : t.accent} />
        <Text variant="micro" color={warm ? t.accentSecondary : t.accent}>
          {label}
        </Text>
      </View>
      <Text variant="meta" color={t.textSecondary}>
        {caption}
      </Text>
      <View className="flex-row gap-1 pt-1">
        {bars.map((height, index) => (
          <View
            key={index}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: index === 2 ? t.outlineVariant : warm ? t.accentSecondary : t.accent,
            }}
          />
        ))}
      </View>
    </View>
  );
}

function ThemePreview({ choice }: { choice: ThemeChoice }) {
  const tokens = TOKENS[choice === 'system' ? 'light' : choice];
  return (
    <View
      className="h-24 w-full justify-between rounded-2xl border p-2"
      style={{ backgroundColor: tokens.background, borderColor: tokens.border }}>
      <Svg width={36} height={36} viewBox="0 0 36 36" fill="none">
        <Path
          d="M31 18A13 13 0 1 1 24 6.5"
          stroke={tokens.accent}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <Circle cx={29} cy={11} r={2.5} fill={tokens.brandApricot} />
      </Svg>
      <View style={{ height: 16, borderRadius: 8, backgroundColor: tokens.accent }} />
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
        <View style={{ width }} className="flex-1 gap-5 px-6 pb-8 pt-8">
          <Animated.View entering={enter(0)} className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <BrandMark />
              <Text variant="heading">awhile</Text>
            </View>
            <View
              className="h-7 flex-row items-center gap-1 rounded-full px-3"
              style={{ backgroundColor: t.surfaceContainer }}>
              <Icon name="star" size={14} color={t.accentSecondary} />
              <Text variant="micro" color={t.textSecondary}>
                Focus timer
              </Text>
            </View>
          </Animated.View>

          <Animated.View entering={enter(60)}>
            <IntroHero />
          </Animated.View>

          <Animated.View entering={enter(120)} className="gap-1">
            <Text variant="title">Focus now. A little longer later.</Text>
            <Text variant="meta" color={t.textSecondary}>
              Awhile is a personal timer. Each block secretly picks a random amount of extra time —
              you can&apos;t see it, and nothing happens at your planned end.
            </Text>
            <Text variant="meta" color={t.textSecondary}>
              Only the final total is revealed when the block finishes.
            </Text>
          </Animated.View>

          <Animated.View entering={enter(180)} className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text variant="micro" uppercase color={t.accent}>
                How a block works
              </Text>
              <Text variant="micro" color={t.accentSecondary}>
                1 cue at true end
              </Text>
            </View>
            <View
              className="gap-2 rounded-3xl border p-4"
              style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
              <View className="flex-row gap-2">
                <BlockStep icon="clock" value="25:00" caption="You pick" tone="neutral" />
                <BlockStep icon="shuffle" value="+? min" caption="Hidden" tone="surprise" />
                <BlockStep icon="check-circle" value="29:00" caption="Revealed" tone="reveal" />
              </View>
            </View>
          </Animated.View>

          <Animated.View entering={enter(240)} className="flex-row gap-2">
            <GuardRail
              icon="shield"
              label="Capped"
              caption="Firm max & hard stop"
              bars={[1, 1, 0]}
            />
            <GuardRail
              icon="bar-chart-2"
              label="Adapts"
              caption="Learns your rhythm"
              bars={[1, 1, 1, 0]}
              warm
            />
          </Animated.View>
        </View>

        <View style={{ width }} className="flex-1 gap-5 px-6 pb-8 pt-10">
          <Animated.View entering={enter(0)} className="flex-row items-start justify-between">
            <View className="gap-1">
              <Text variant="title">Pick a look.</Text>
              <Text variant="meta" color={t.textSecondary}>
                Change it any time in Settings.
              </Text>
            </View>
            <View className="flex-row -space-x-2" pointerEvents="none">
              <View
                className="h-7 w-7 rounded-full border-2"
                style={{ backgroundColor: t.accent, borderColor: t.background }}
              />
              <View
                className="h-7 w-7 rounded-full border-2"
                style={{ backgroundColor: t.secondaryContainer, borderColor: t.background }}
              />
              <View
                className="h-7 w-7 rounded-full border-2"
                style={{ backgroundColor: t.surfaceVariant, borderColor: t.background }}
              />
            </View>
          </Animated.View>

          <Animated.View entering={enter(60)}>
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
                          backgroundColor: selected ? t.surfaceVariant : t.surfaceLowest,
                          borderColor: selected ? t.accent : t.outlineVariant,
                          borderWidth: selected ? 2 : 1,
                        }}
                        className="gap-2 rounded-3xl p-3">
                        <View className="flex-row items-center justify-between">
                          <Icon
                            name={item.icon}
                            size={18}
                            color={selected ? t.accent : t.textSecondary}
                          />
                          {selected ? (
                            <View
                              className="h-5 w-5 items-center justify-center rounded-full"
                              style={{ backgroundColor: t.accent }}>
                              <Icon name="check" size={14} color={t.onAccent} />
                            </View>
                          ) : null}
                        </View>
                        <ThemePreview choice={item.key} />
                        <Text variant="label" color={selected ? t.accent : t.text}>
                          {item.label}
                        </Text>
                      </PressableScale>
                    </Animated.View>
                  );
                })}
              </View>
            ))}
          </View>

          <Animated.View entering={enter(380)} className="gap-2">
            <View className="flex-row gap-2">
              {[
                { icon: 'user-x' as const, label: 'No account' },
                { icon: 'eye-off' as const, label: 'No tracking' },
                { icon: 'download' as const, label: 'JSON export' },
              ].map((item) => (
                <View
                  key={item.label}
                  className="flex-1 items-center gap-1 rounded-2xl border p-2"
                  style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
                  <Icon name={item.icon} size={18} color={t.accent} />
                  <Text variant="micro" color={t.textSecondary}>
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      <View className="gap-5 px-6 pb-8 pt-6">
        <View className="h-2 flex-row items-center justify-center gap-2">
          {Array.from({ length: PAGE_COUNT }, (_, index) => (
            <PressableScale
              key={index}
              accessibilityRole="button"
              accessibilityLabel={index === 0 ? 'Back to intro' : `Step ${index + 1} of 2`}
              disabled={index !== 0 || page !== 1}
              onPress={() => goTo(0)}
              style={{
                width: index === page ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: index === page ? t.accent : t.outlineVariant,
              }}>
              <View />
            </PressableScale>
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
