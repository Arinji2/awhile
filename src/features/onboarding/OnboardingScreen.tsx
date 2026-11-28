import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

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

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const red = parseInt(clean.slice(0, 2), 16);
  const green = parseInt(clean.slice(2, 4), 16);
  const blue = parseInt(clean.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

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
      <Circle cx={21.5} cy={7.5} r={2.5} fill={t.brandApricot} />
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

type ChipKind = 'apricot' | 'surface' | 'outline';

function FloatingChip({
  label,
  top,
  left,
  delay,
  height = 26,
  kind,
  font,
  fontSize,
}: {
  label: string;
  top: number;
  left: number;
  delay: number;
  height?: number;
  kind: ChipKind;
  font: 'mono' | 'sans';
  fontSize: number;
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
    float.value = withDelay(
      delay,
      withRepeat(withTiming(5, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true)
    );
    return () => cancelAnimation(float);
  }, [reduced, float, delay]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -float.value }] }));

  const background =
    kind === 'apricot'
      ? t.secondaryContainer
      : kind === 'surface'
        ? t.surfaceVariant
        : t.surfaceLowest;
  const color =
    kind === 'apricot' ? t.onSecondaryContainer : kind === 'surface' ? t.accent : t.text;

  return (
    <Animated.View
      style={[
        style,
        {
          position: 'absolute',
          top,
          left,
          height,
          borderRadius: height / 2,
          backgroundColor: background,
          borderWidth: kind === 'outline' ? 1 : 0,
          borderColor: t.outlineVariant,
          paddingHorizontal: 10,
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}>
      <Text
        variant="micro"
        color={color}
        numberOfLines={1}
        style={{
          fontFamily: font === 'mono' ? 'SplineSansMono-600' : 'InstrumentSans-600',
          fontSize,
          letterSpacing: 0,
        }}>
        {label}
      </Text>
    </Animated.View>
  );
}

function IntroHero() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const orbit = useSharedValue(0);
  const reverse = useSharedValue(360);
  const breathe = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(orbit);
      cancelAnimation(reverse);
      cancelAnimation(breathe);
      orbit.value = 0;
      reverse.value = 0;
      breathe.value = 1;
      return;
    }
    orbit.value = withRepeat(withTiming(360, { duration: 14_000, easing: Easing.linear }), -1);
    reverse.value = withRepeat(withTiming(0, { duration: 20_000, easing: Easing.linear }), -1);
    breathe.value = withRepeat(
      withTiming(1.05, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(orbit);
      cancelAnimation(reverse);
      cancelAnimation(breathe);
    };
  }, [reduced, orbit, reverse, breathe]);

  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value}deg` }] }));
  const reverseStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${reverse.value}deg` }] }));
  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));

  return (
    <View
      className="w-full items-center justify-center rounded-3xl border px-4 py-5"
      style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant, overflow: 'hidden' }}>
      <View style={{ width: 260, height: 148, alignItems: 'center', justifyContent: 'center' }}>
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          viewBox="0 0 260 148"
          preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="hero-apricot-glow">
              <Stop offset="0" stopColor={t.secondaryContainer} stopOpacity={0.22} />
              <Stop offset="1" stopColor={t.secondaryContainer} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="hero-pine-glow">
              <Stop offset="0" stopColor={t.brandPine} stopOpacity={0.22} />
              <Stop offset="1" stopColor={t.brandPine} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={228} cy={32} r={72} fill="url(#hero-apricot-glow)" />
          <Circle cx={32} cy={116} r={72} fill="url(#hero-pine-glow)" />
        </Svg>

        <Animated.View
          pointerEvents="none"
          style={[orbitStyle, { position: 'absolute', left: 60, top: 4, width: 140, height: 140 }]}>
          <Svg width={140} height={140} viewBox="0 0 140 140" fill="none">
            <Circle
              cx={70}
              cy={70}
              r={60}
              stroke={t.outlineVariant}
              strokeWidth={1.5}
              strokeDasharray="5 6"
              fill="none"
            />
            <Circle cx={112} cy={27} r={5.5} fill={t.brandApricot} />
            <Circle cx={28} cy={113} r={4} fill="#90D4B9" />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            reverseStyle,
            { position: 'absolute', left: 78, top: 22, width: 104, height: 104 },
          ]}>
          <Svg width={104} height={104} viewBox="0 0 104 104" fill="none">
            <Circle
              cx={52}
              cy={52}
              r={46}
              stroke={t.surfaceVariant}
              strokeWidth={1.5}
              strokeDasharray="10 8"
              fill="none"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[coreStyle, { position: 'absolute', left: 94, top: 38, width: 72, height: 72 }]}>
          <Svg width={72} height={72} viewBox="0 0 72 72" fill="none">
            <Circle
              cx={36}
              cy={36}
              r={35}
              fill={t.surfaceLowest}
              stroke={t.surfaceVariant}
              strokeWidth={1.5}
            />
            <Path
              d="M64 36A28 28 0 1 1 49 11.2"
              stroke={t.accent}
              strokeWidth={t.isDark ? 4 : 5}
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx={57} cy={16} r={3.5} fill={t.brandApricot} />
          </Svg>
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text
              variant="mono"
              style={{ fontFamily: 'SplineSansMono-600', fontSize: 13, letterSpacing: 0 }}>
              25:00
            </Text>
          </View>
        </Animated.View>

        <FloatingChip
          label="+5s?"
          top={24}
          left={14}
          delay={0}
          height={26}
          kind="apricot"
          font="mono"
          fontSize={11}
        />
        <FloatingChip
          label="No buzz"
          top={92}
          left={188}
          delay={800}
          height={26}
          kind="surface"
          font="sans"
          fontSize={11}
        />
        <FloatingChip
          label="Local"
          top={96}
          left={20}
          delay={1400}
          height={24}
          kind="outline"
          font="sans"
          fontSize={10}
        />
      </View>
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
  const dark = t.isDark;
  const background = dark
    ? t.surfaceLowest
    : tone === 'surprise'
      ? t.secondaryContainer
      : tone === 'reveal'
        ? t.surfaceVariant
        : t.surfaceLow;
  const borderColor = dark
    ? tone === 'neutral'
      ? withAlpha(t.outlineVariant, 0.4)
      : tone === 'surprise'
        ? withAlpha(t.accentSecondary, 0.3)
        : withAlpha(t.accent, 0.3)
    : t.outlineVariant;
  const color =
    tone === 'surprise' ? (dark ? t.accentSecondary : t.onSecondaryContainer) : t.accent;
  return (
    <View
      className="flex-1 items-center gap-1 rounded-2xl p-2"
      style={{ backgroundColor: background, borderColor, borderWidth: 1 }}>
      <Icon name={icon} size={18} color={color} />
      <Text variant="mono" color={dark ? color : t.text}>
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
  vertical = false,
}: {
  icon: IconName;
  label: string;
  caption: string;
  bars: readonly number[];
  warm?: boolean;
  vertical?: boolean;
}) {
  const { t } = useTheme();
  const colors = warm
    ? [t.accentSecondary, t.accent, t.accentSecondary, t.surfaceHighest]
    : [t.accent, t.accent, t.outlineVariant];
  return (
    <View
      className="flex-1 gap-2 rounded-3xl border p-3"
      style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
      <View className="flex-row items-center justify-between">
        <Icon name={icon} size={18} color={warm ? t.accentSecondary : t.accent} />
        <Text variant="micro" color={warm ? t.accentSecondary : t.accent}>
          {label}
        </Text>
      </View>
      <Text variant="meta" color={t.text}>
        {caption}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 10 }}>
        {bars.map((height, index) => (
          <View
            key={index}
            style={{
              width: vertical ? 8 : undefined,
              flex: vertical ? undefined : 1,
              height,
              borderRadius: vertical ? 4 : 3,
              backgroundColor: colors[index] ?? t.outlineVariant,
            }}
          />
        ))}
      </View>
    </View>
  );
}

function previewTokens(choice: ThemeChoice) {
  if (choice === 'system') {
    return {
      background: TOKENS.light.surfaceContainer,
      border: TOKENS.light.outlineVariant,
      accent: TOKENS.light.accent,
      dot: TOKENS.light.brandApricot,
    };
  }
  if (choice === 'dark') {
    return {
      background: TOKENS.dark.surfaceContainer,
      border: TOKENS.dark.outlineVariant,
      accent: TOKENS.dark.accent,
      dot: TOKENS.dark.brandApricot,
    };
  }
  if (choice === 'colorful') {
    return {
      background: TOKENS.colorful.accentSoft,
      border: TOKENS.colorful.border,
      accent: TOKENS.colorful.accent,
      dot: TOKENS.colorful.brandPine,
    };
  }
  return {
    background: TOKENS.light.surfaceLowest,
    border: TOKENS.light.outlineVariant,
    accent: TOKENS.light.accent,
    dot: TOKENS.light.brandApricot,
  };
}

function ThemePreview({ choice }: { choice: ThemeChoice }) {
  const tokens = previewTokens(choice);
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
        <Circle cx={29} cy={11} r={2.5} fill={tokens.dot} />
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
        <View style={{ width }} className="flex-1">
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 24,
              paddingTop: 32,
              paddingBottom: 24,
            }}>
            <View className="gap-5">
              <Animated.View entering={enter(0)} className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <BrandMark />
                  <Text variant="heading">awhile</Text>
                </View>
                <View
                  className="h-7 flex-row items-center gap-1 rounded-full px-3"
                  style={{
                    backgroundColor: t.isDark ? t.accentSoft : 'rgba(253, 132, 74, 0.25)',
                  }}>
                  <Icon
                    name="star"
                    size={14}
                    color={t.isDark ? t.accentSecondary : t.onSecondaryContainer}
                  />
                  <Text
                    variant="micro"
                    color={t.isDark ? t.accentSecondary : t.onSecondaryContainer}>
                    Focus timer
                  </Text>
                </View>
              </Animated.View>

              <Animated.View entering={enter(60)}>
                <IntroHero />
              </Animated.View>

              <Animated.View entering={enter(120)} className="gap-2">
                <Text variant="title">Focus now. A little longer later.</Text>
                <Text variant="meta" color={t.textSecondary}>
                  A calm timer that quietly stretches your streak—revealed only at the end.
                </Text>
              </Animated.View>

              <Animated.View entering={enter(180)}>
                <View
                  className="gap-3 rounded-3xl border p-4"
                  style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
                  <View className="flex-row items-center justify-between">
                    <Text variant="micro" uppercase color={t.accent}>
                      How a block works
                    </Text>
                    <Text variant="micro" color={t.accentSecondary}>
                      1 cue at true end
                    </Text>
                  </View>
                  <View className="flex-row gap-2">
                    <BlockStep icon="clock" value="25:00" caption="You pick" tone="neutral" />
                    <BlockStep icon="shuffle" value="+? min" caption="Hidden" tone="surprise" />
                    <BlockStep icon="star" value="29:00" caption="Revealed" tone="reveal" />
                  </View>
                </View>
              </Animated.View>

              <Animated.View entering={enter(240)} className="flex-row gap-2">
                <GuardRail
                  icon="shield"
                  label="Capped"
                  caption="Firm max & hard stop"
                  bars={[6, 6, 6]}
                />
                <GuardRail
                  icon="bar-chart-2"
                  label="Adapts"
                  caption="Learns your rhythm"
                  bars={[6, 10, 8, 4]}
                  warm
                  vertical
                />
              </Animated.View>
            </View>
          </ScrollView>
        </View>

        <View style={{ width }} className="flex-1">
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 24,
              paddingTop: 40,
              paddingBottom: 24,
            }}>
            <View className="gap-5">
              <Animated.View entering={enter(0)} className="flex-row items-start justify-between">
                <View className="gap-1">
                  <Text variant="title">Pick a look.</Text>
                  <Text variant="meta" color={t.textSecondary}>
                    Change it any time in Settings.
                  </Text>
                </View>
                <View className="flex-row" pointerEvents="none">
                  {[t.accent, t.secondaryContainer, t.surfaceVariant].map((color, index) => (
                    <View
                      key={index}
                      className="h-7 w-7 rounded-full border-2"
                      style={{
                        backgroundColor: color,
                        borderColor: t.background,
                        marginLeft: index === 0 ? 0 : -8,
                      }}
                    />
                  ))}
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
          </ScrollView>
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
