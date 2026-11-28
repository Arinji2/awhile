import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  FadeInDown,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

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

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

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

function HeroBadge({
  label,
  icon,
  position,
  delay,
  background,
  color,
  iconColor,
  outline = false,
  fontSize = 11,
}: {
  label: string;
  icon: IconName;
  position: { top?: number; bottom?: number; left?: number; right?: number };
  delay: number;
  background: string;
  color: string;
  iconColor?: string;
  outline?: boolean;
  fontSize?: number;
}) {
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
      withRepeat(withTiming(5, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true)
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
          ...position,
          height: 26,
          borderRadius: 13,
          backgroundColor: background,
          borderWidth: outline ? 1 : 0,
          borderColor: withAlpha('#BFC9C3', 0.55),
          paddingHorizontal: 10,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
        },
      ]}>
      <Icon name={icon} size={13} color={iconColor ?? color} />
      <Text
        variant="label"
        color={color}
        numberOfLines={1}
        style={{ fontSize, letterSpacing: 0, fontWeight: '600' }}>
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
  const spark = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(orbit);
      cancelAnimation(reverse);
      cancelAnimation(breathe);
      cancelAnimation(spark);
      orbit.value = 0;
      reverse.value = 0;
      breathe.value = 1;
      spark.value = 1;
      return;
    }
    orbit.value = withRepeat(withTiming(360, { duration: 16_000, easing: Easing.linear }), -1);
    reverse.value = withRepeat(withTiming(0, { duration: 22_000, easing: Easing.linear }), -1);
    breathe.value = withRepeat(
      withTiming(1.045, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    spark.value = withRepeat(
      withTiming(1.3, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(orbit);
      cancelAnimation(reverse);
      cancelAnimation(breathe);
      cancelAnimation(spark);
    };
  }, [reduced, orbit, reverse, breathe, spark]);

  const orbitStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value}deg` }] }));
  const reverseStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${reverse.value}deg` }] }));
  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));
  const sparkProps = useAnimatedProps(() => ({
    r: 3.4 * spark.value,
    opacity: 0.9 + (spark.value - 1) * 0.33,
  }));

  return (
    <View
      className="w-full items-center justify-center rounded-2xl border px-4 py-6"
      style={{
        backgroundColor: t.isDark ? t.surfaceLow : t.surfaceLowest,
        borderColor: withAlpha('#BFC9C3', 0.45),
        overflow: 'hidden',
      }}>
      <View style={{ width: 300, height: 148, alignItems: 'center', justifyContent: 'center' }}>
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          viewBox="0 0 300 148"
          preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="intro-aura-apricot">
              <Stop
                offset="0"
                stopColor={t.secondaryContainer}
                stopOpacity={t.isDark ? 0.14 : 0.18}
              />
              <Stop offset="1" stopColor={t.secondaryContainer} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="intro-aura-pine">
              <Stop offset="0" stopColor={t.brandPine} stopOpacity={t.isDark ? 0.12 : 0.13} />
              <Stop offset="1" stopColor={t.brandPine} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={250} cy={10} r={96} fill="url(#intro-aura-apricot)" />
          <Circle cx={20} cy={140} r={96} fill="url(#intro-aura-pine)" />
        </Svg>

        <Animated.View
          pointerEvents="none"
          style={[orbitStyle, { position: 'absolute', left: 0, top: 0, width: 300, height: 148 }]}>
          <Svg width={300} height={148} viewBox="0 0 300 148" fill="none">
            <Circle
              cx={150}
              cy={74}
              r={61}
              stroke={t.outlineVariant}
              strokeWidth={1.4}
              strokeDasharray="4 6"
              fill="none"
            />
            <Circle cx={193} cy={31} r={5} fill={withAlpha(t.brandApricot, 0.78)} />
            <Circle cx={107} cy={117} r={3.8} fill={withAlpha(t.accent, 0.72)} />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            reverseStyle,
            { position: 'absolute', left: 0, top: 0, width: 300, height: 148 },
          ]}>
          <Svg width={300} height={148} viewBox="0 0 300 148" fill="none">
            <Circle
              cx={150}
              cy={74}
              r={47}
              stroke={withAlpha('#BFC9C3', 0.55)}
              strokeWidth={1.3}
              strokeDasharray="9 7"
              fill="none"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[coreStyle, { position: 'absolute', left: 0, top: 0, width: 300, height: 148 }]}>
          <Svg width={300} height={148} viewBox="0 0 300 148" fill="none">
            <Circle
              cx={150}
              cy={74}
              r={36}
              fill={t.surfaceLowest}
              stroke={withAlpha('#BFC9C3', 0.55)}
              strokeWidth={1.5}
            />
            <Path
              d="M178 74A28 28 0 1 1 163 49.2"
              stroke={withAlpha(t.accent, 0.82)}
              strokeWidth={4.5}
              strokeLinecap="round"
              fill="none"
            />
            <AnimatedCircle
              cx={171}
              cy={54}
              fill={withAlpha(t.brandApricot, 0.82)}
              animatedProps={sparkProps}
            />
          </Svg>
        </Animated.View>

        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={300} height={148} viewBox="0 0 300 148" fill="none">
            <SvgText
              x={150}
              y={79}
              textAnchor="middle"
              fill={t.text}
              fontFamily="Spline Sans Mono"
              fontSize={13.5}
              fontWeight="600">
              25:00
            </SvgText>
          </Svg>
        </View>

        <HeroBadge
          label="Silent flow"
          icon="activity"
          position={{ top: 14, left: 6 }}
          delay={0}
          background={t.isDark ? t.secondaryContainer : withAlpha('#FD844A', 0.32)}
          color={t.isDark ? t.onSecondaryContainer : '#6A2600'}
        />
        <HeroBadge
          label="No mid-alarm"
          icon="bell-off"
          position={{ bottom: 16, right: 4 }}
          delay={900}
          background={withAlpha(t.surfaceVariant, 0.82)}
          color={withAlpha(t.accent, 0.86)}
        />
        <HeroBadge
          label="100% local"
          icon="lock"
          position={{ bottom: 16, left: 10 }}
          delay={1700}
          background={t.surfaceLowest}
          color={t.text}
          iconColor={t.accent}
          outline
          fontSize={10.5}
        />
      </View>
    </View>
  );
}

function FocusWaveCard() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const dash = useSharedValue(reduced ? 0 : 380);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(dash);
      cancelAnimation(progress);
      dash.value = 0;
      progress.value = 0;
      return;
    }
    dash.value = withTiming(0, { duration: 1800, easing: Easing.out(Easing.cubic) });
    progress.value = withRepeat(withTiming(1, { duration: 5500, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(dash);
      cancelAnimation(progress);
    };
  }, [reduced, dash, progress]);

  const waveProps = useAnimatedProps(() => ({ strokeDashoffset: dash.value }));
  const travellerProps = useAnimatedProps(() => ({
    cx: interpolate(progress.value, [0, 0.45, 0.78, 1], [10, 130, 232, 290], Extrapolation.CLAMP),
    cy: interpolate(progress.value, [0, 0.45, 0.78, 1], [52, 22, 16, 44], Extrapolation.CLAMP),
  }));

  return (
    <View
      className="gap-2.5 rounded-xl border p-3.5"
      style={{ backgroundColor: t.surface, borderColor: withAlpha('#BFC9C3', 0.55) }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <Icon name="activity" size={16} color={t.accent} />
          <Text variant="micro" color={t.accent}>
            The science of flow
          </Text>
        </View>
        <Text variant="meta" color={t.textSecondary}>
          Paced to attention
        </Text>
      </View>

      <View
        className="rounded-xl px-2.5 pb-1.5 pt-2.5"
        style={{
          backgroundColor: t.surfaceLow,
          borderColor: withAlpha('#BFC9C3', 0.55),
          borderWidth: 1,
        }}>
        <Svg viewBox="0 0 300 74" style={{ width: '100%', height: 74 }} fill="none">
          <Defs>
            <LinearGradient id="flowArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#246A54" stopOpacity={0.24} />
              <Stop offset="1" stopColor="#246A54" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Line
            x1={8}
            y1={54}
            x2={292}
            y2={54}
            stroke={withAlpha('#BFC9C3', 0.55)}
            strokeWidth={1}
            strokeDasharray="3 4"
          />
          <Line
            x1={150}
            y1={8}
            x2={150}
            y2={56}
            stroke={withAlpha('#BFC9C3', 0.55)}
            strokeWidth={1}
            strokeDasharray="2 4"
          />
          <Path
            d="M 10 52 C 55 50, 75 26, 130 22 C 175 18, 200 32, 232 16 C 258 4, 276 28, 290 44 L 290 54 L 10 54 Z"
            fill="url(#flowArea)"
          />
          <AnimatedPath
            d="M 10 52 C 55 50, 75 26, 130 22 C 175 18, 200 32, 232 16 C 258 4, 276 28, 290 44"
            stroke={t.accent}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeDasharray={380}
            fill="none"
            animatedProps={waveProps}
          />
          <Circle cx={10} cy={52} r={3.5} fill={t.surface} stroke={t.accent} strokeWidth={2} />
          <Circle cx={148} cy={21} r={4} fill={t.surface} stroke={t.accent} strokeWidth={2} />
          <Circle
            cx={244}
            cy={12}
            r={4.5}
            fill={t.surface}
            stroke={t.brandApricot}
            strokeWidth={2.2}
          />
          <Circle cx={290} cy={44} r={3.5} fill={t.accent} />
          <AnimatedCircle r={4.5} fill={t.brandApricot} animatedProps={travellerProps} />
          <SvgText
            x={10}
            y={69}
            textAnchor="start"
            fill={t.textSecondary}
            fontSize={9.5}
            fontWeight="600">
            Settle in
          </SvgText>
          <SvgText
            x={148}
            y={69}
            textAnchor="middle"
            fill={t.accent}
            fontSize={9.5}
            fontWeight="600">
            Deep flow
          </SvgText>
          <SvgText
            x={244}
            y={69}
            textAnchor="middle"
            fill={t.accentSecondary}
            fontSize={9.5}
            fontWeight="600">
            Momentum peak
          </SvgText>
        </Svg>
      </View>

      <Text variant="meta" color={t.textSecondary}>
        Starting easy lowers procrastination; gently carrying momentum past your comfort zone builds
        real endurance.
      </Text>
    </View>
  );
}

const OUTCOME_LABELS = ['Sometimes +0m', 'Quiet stretch', 'Deep push', 'Revealed at end'];

function OutcomeCard() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const [active, setActive] = useState(0);
  const rotation = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced) return undefined;
    const interval = setInterval(() => setActive((index) => (index + 1) % 4), 1700);
    return () => clearInterval(interval);
  }, [reduced]);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(rotation);
      cancelAnimation(scale);
      rotation.value = 0;
      scale.value = 1;
      return;
    }
    rotation.value = withRepeat(
      withSequence(
        withTiming(18, { duration: 420 }),
        withTiming(-10, { duration: 294 }),
        withTiming(0, { duration: 336 }),
        withTiming(0, { duration: 2100 })
      ),
      -1
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 420 }),
        withTiming(1.05, { duration: 294 }),
        withTiming(1, { duration: 336 }),
        withTiming(1, { duration: 2100 })
      ),
      -1
    );
    return () => {
      cancelAnimation(rotation);
      cancelAnimation(scale);
    };
  }, [reduced, rotation, scale]);

  const diceStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }, { scale: scale.value }],
  }));

  const tiles = [
    { value: '+0m', caption: 'On time', color: t.text },
    { value: '+?m', caption: 'Light', color: t.accent },
    { value: '+?m', caption: 'Stretch', color: t.accentSecondary },
    { value: '', caption: 'Reveal', color: t.textSecondary },
  ];

  return (
    <View
      className="gap-2.5 rounded-xl border p-3.5"
      style={{ backgroundColor: t.surface, borderColor: withAlpha('#BFC9C3', 0.55) }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <Animated.View style={diceStyle}>
            <Icon name="activity" size={16} color={t.accentSecondary} />
          </Animated.View>
          <Text variant="micro" color={t.accentSecondary}>
            Unpredictable by design
          </Text>
        </View>
        <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: t.accentSoft }}>
          <Text variant="mono" color={t.accentSecondary}>
            {OUTCOME_LABELS[active]}
          </Text>
        </View>
      </View>

      <View className="flex-row gap-1.5">
        {tiles.map((tile, index) => {
          const highlighted = active === index;
          return (
            <View
              key={tile.caption}
              className="h-[54px] flex-1 items-center justify-end gap-1 rounded-xl border p-2"
              style={{
                backgroundColor: highlighted ? t.surfaceVariant : t.surfaceLow,
                borderColor: highlighted
                  ? index === 2
                    ? t.accentSecondary
                    : t.accent
                  : withAlpha('#BFC9C3', 0.55),
                opacity: highlighted ? 1 : 0.78,
                transform: [{ translateY: highlighted ? -3 : 0 }],
              }}>
              {index === 3 ? (
                <Icon name="check-circle" size={14} color={tile.color} />
              ) : (
                <Text variant="mono" color={tile.color}>
                  {tile.value}
                </Text>
              )}
              <Text variant="micro" color={t.textSecondary} numberOfLines={1}>
                {tile.caption}
              </Text>
            </View>
          );
        })}
      </View>

      <Text variant="meta" color={t.textSecondary}>
        Every block rolls fresh—sometimes nothing is added at all. Because you never know when it
        ends, you stop clock-watching.
      </Text>
    </View>
  );
}

function EqualizerBars() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const first = useSharedValue(0);
  const second = useSharedValue(0);
  const third = useSharedValue(0);
  const fourth = useSharedValue(0);

  useEffect(() => {
    if (reduced) return undefined;
    const loop = (value: SharedValue<number>, delay: number) => {
      value.value = withDelay(
        delay,
        withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true)
      );
    };
    loop(first, 0);
    loop(second, 250);
    loop(third, 500);
    loop(fourth, 750);
    return () => {
      cancelAnimation(first);
      cancelAnimation(second);
      cancelAnimation(third);
      cancelAnimation(fourth);
    };
  }, [reduced, first, second, third, fourth]);

  const firstStyle = useAnimatedStyle(() => ({
    height: interpolate(first.value, [0, 1], [7, 13]),
  }));
  const secondStyle = useAnimatedStyle(() => ({
    height: interpolate(second.value, [0, 1], [14, 6]),
  }));
  const thirdStyle = useAnimatedStyle(() => ({
    height: interpolate(third.value, [0, 1], [9, 15]),
  }));
  const fourthStyle = useAnimatedStyle(() => ({
    height: interpolate(fourth.value, [0, 1], [5, 11]),
  }));

  const colors = [t.accentSecondary, t.accent, t.accentSecondary, t.outlineVariant];
  return (
    <View className="h-[15px] flex-row items-end gap-1">
      {[firstStyle, secondStyle, thirdStyle, fourthStyle].map((style, index) => (
        <Animated.View
          key={index}
          style={[
            style,
            { width: 8, borderRadius: 4, backgroundColor: colors[index] ?? t.outlineVariant },
          ]}
        />
      ))}
    </View>
  );
}

function GuardRailCard({
  icon,
  label,
  caption,
  color,
  children,
}: {
  icon: IconName;
  label: string;
  caption: string;
  color: string;
  children: ReactNode;
}) {
  const { t } = useTheme();
  return (
    <View
      className="flex-1 gap-1.5 rounded-xl border p-3"
      style={{ backgroundColor: t.surfaceLow, borderColor: withAlpha('#BFC9C3', 0.55) }}>
      <View className="flex-row items-center justify-between">
        <Icon name={icon} size={17} color={color} />
        <Text variant="label" color={color}>
          {label}
        </Text>
      </View>
      <Text variant="label" color={t.text}>
        {caption}
      </Text>
      {children}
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
              paddingTop: 36,
              paddingBottom: 32,
            }}>
            <View className="gap-5">
              <Animated.View entering={enter(40)} className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2.5">
                  <BrandMark size={26} />
                  <Text variant="heading">awhile</Text>
                </View>
                <View
                  className="h-7 flex-row items-center gap-1.5 rounded-full px-3"
                  style={{
                    backgroundColor: t.isDark ? t.secondaryContainer : withAlpha('#FD844A', 0.24),
                  }}>
                  <Icon
                    name="activity"
                    size={14}
                    color={t.isDark ? t.accentSecondary : '#6A2600'}
                  />
                  <Text variant="micro" color={t.isDark ? t.accentSecondary : '#6A2600'}>
                    Focus timer
                  </Text>
                </View>
              </Animated.View>

              <Animated.View entering={enter(110)}>
                <IntroHero />
              </Animated.View>

              <Animated.View entering={enter(180)} className="gap-2">
                <Text variant="title">Focus now. Stay a little longer.</Text>
                <Text
                  variant="body"
                  color={t.textSecondary}
                  style={{ fontSize: 13.5, lineHeight: 19 }}>
                  Designed around human psychology—Awhile protects your focus when it deepens, with
                  no jarring alarms along the way.
                </Text>
              </Animated.View>

              <Animated.View entering={enter(250)}>
                <FocusWaveCard />
              </Animated.View>

              <Animated.View entering={enter(320)}>
                <OutcomeCard />
              </Animated.View>

              <Animated.View entering={enter(320)} className="flex-row gap-2.5">
                <GuardRailCard
                  icon="shield"
                  label="Capped"
                  caption="Hard stops & max"
                  color={t.accent}>
                  <View className="flex-row gap-1 pt-0.5">
                    <View
                      className="h-1.5 flex-1 rounded-full"
                      style={{ backgroundColor: t.accent }}
                    />
                    <View
                      className="h-1.5 flex-1 rounded-full"
                      style={{ backgroundColor: t.accent }}
                    />
                    <View
                      className="h-1.5 flex-1 rounded-full"
                      style={{ backgroundColor: t.outlineVariant }}
                    />
                  </View>
                </GuardRailCard>
                <GuardRailCard
                  icon="heart"
                  label="Burnout guard"
                  caption="Adapts & eases off"
                  color={t.accentSecondary}>
                  <EqualizerBars />
                </GuardRailCard>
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
          <Button label="Continue" icon="arrow-right" onPress={() => goTo(1)} />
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
