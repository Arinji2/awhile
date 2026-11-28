import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, View, useColorScheme, useWindowDimensions } from 'react-native';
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
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { ThemeChoice } from '@/core/types';
import { ensurePermission } from '@/services/notifications';
import { stopChime } from '@/services/sound';
import { usePrefs } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme/ThemeProvider';
import { TOKENS } from '@/theme/tokens';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { ToggleRow } from '@/ui/ToggleRow';
import { useIsDesktop } from '@/ui/useIsDesktop';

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
}: {
  label: string;
  icon: IconName;
  position: { top?: number; bottom?: number; left?: number; right?: number };
  delay: number;
  background: string;
  color: string;
  iconColor?: string;
  outline?: boolean;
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
      withRepeat(withTiming(5, { duration: 3400, easing: Easing.inOut(Easing.sin) }), -1, true)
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
          height: 28,
          borderRadius: 14,
          backgroundColor: background,
          borderWidth: outline ? 1 : 0,
          borderColor: withAlpha(t.outlineVariant, 0.55),
          paddingHorizontal: 11,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
        },
      ]}>
      <Icon name={icon} size={13} color={iconColor ?? color} />
      <Text
        variant="label"
        color={color}
        numberOfLines={1}
        style={{ fontSize: 11, letterSpacing: 0, fontWeight: '600' }}>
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
      withTiming(1.28, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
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
      className="w-full items-center justify-center rounded-3xl border px-4 py-6"
      style={{
        backgroundColor: t.isDark ? t.surfaceLow : t.surfaceLowest,
        borderColor: withAlpha(t.outlineVariant, 0.55),
        overflow: 'hidden',
      }}>
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 320 180"
        preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="intro-aura-apricot">
            <Stop offset="0" stopColor={t.secondaryContainer} stopOpacity={t.isDark ? 0.16 : 0.2} />
            <Stop offset="1" stopColor={t.secondaryContainer} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="intro-aura-pine">
            <Stop offset="0" stopColor={t.brandPine} stopOpacity={t.isDark ? 0.14 : 0.14} />
            <Stop offset="1" stopColor={t.brandPine} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={280} cy={18} r={112} fill="url(#intro-aura-apricot)" />
        <Circle cx={30} cy={165} r={112} fill="url(#intro-aura-pine)" />
      </Svg>

      <View style={{ width: 312, height: 156, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          pointerEvents="none"
          style={[orbitStyle, { position: 'absolute', left: 0, top: 0, width: 312, height: 156 }]}>
          <Svg width={312} height={156} viewBox="0 0 312 156" fill="none">
            <Circle
              cx={156}
              cy={78}
              r={63}
              stroke={t.outlineVariant}
              strokeWidth={1.4}
              strokeDasharray="4 6"
              fill="none"
            />
            <Circle cx={200} cy={34} r={5} fill={withAlpha(t.brandApricot, 0.85)} />
            <Circle cx={112} cy={122} r={3.8} fill={withAlpha(t.accent, 0.78)} />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            reverseStyle,
            { position: 'absolute', left: 0, top: 0, width: 312, height: 156 },
          ]}>
          <Svg width={312} height={156} viewBox="0 0 312 156" fill="none">
            <Circle
              cx={156}
              cy={78}
              r={49}
              stroke={withAlpha(t.outlineVariant, 0.55)}
              strokeWidth={1.3}
              strokeDasharray="9 7"
              fill="none"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[coreStyle, { position: 'absolute', left: 0, top: 0, width: 312, height: 156 }]}>
          <Svg width={312} height={156} viewBox="0 0 312 156" fill="none">
            <Circle
              cx={156}
              cy={78}
              r={36}
              fill={t.surfaceLowest}
              stroke={withAlpha(t.outlineVariant, 0.6)}
              strokeWidth={1.5}
            />
            <Path
              d="M184 78A28 28 0 1 1 169 53.2"
              stroke={withAlpha(t.accent, 0.9)}
              strokeWidth={4.5}
              strokeLinecap="round"
              fill="none"
            />
            <AnimatedCircle
              cx={177}
              cy={58}
              fill={withAlpha(t.brandApricot, 0.9)}
              animatedProps={sparkProps}
            />
          </Svg>
        </Animated.View>

        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={312} height={156} viewBox="0 0 312 156" fill="none">
            <SvgText
              x={156}
              y={83}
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
          label="Easy start"
          icon="compass"
          position={{ top: 10, left: 4 }}
          delay={0}
          background={t.isDark ? t.secondaryContainer : withAlpha('#FD844A', 0.28)}
          color={t.isDark ? t.onSecondaryContainer : '#6A2600'}
        />
        <HeroBadge
          label="Quiet flow"
          icon="trending-up"
          position={{ bottom: 12, right: 4 }}
          delay={950}
          background={withAlpha(t.surfaceVariant, 0.9)}
          color={t.accent}
        />
        <HeroBadge
          label="100% local"
          icon="lock"
          position={{ bottom: 12, left: 4 }}
          delay={1750}
          background={t.surfaceLowest}
          color={t.text}
          iconColor={t.accent}
          outline
        />
      </View>
    </View>
  );
}

function HowItWorksCard() {
  const { t } = useTheme();
  const steps = [
    {
      icon: 'clock' as const,
      value: '25:00',
      caption: 'Pick a start',
      bg: t.surfaceLow,
      border: withAlpha(t.outlineVariant, 0.55),
      color: t.text,
      iconColor: t.accent,
    },
    {
      icon: 'trending-up' as const,
      value: '+? min',
      caption: 'Quietly added',
      bg: t.isDark ? t.surfaceLow : withAlpha('#FD844A', 0.14),
      border: withAlpha(t.accentSecondary, 0.35),
      color: t.accentSecondary,
      iconColor: t.accentSecondary,
    },
    {
      icon: 'star' as const,
      value: '32:00',
      caption: 'Revealed later',
      bg: t.isDark ? t.surfaceLow : t.surfaceVariant,
      border: withAlpha(t.accent, 0.35),
      color: t.accent,
      iconColor: t.accent,
    },
  ];

  return (
    <View
      className="gap-4 rounded-3xl border p-5"
      style={{ backgroundColor: t.surface, borderColor: withAlpha(t.outlineVariant, 0.55) }}>
      <View className="flex-row items-center justify-between">
        <Text variant="micro" uppercase color={t.accent}>
          How a block works
        </Text>
        <Text variant="meta" color={t.textSecondary}>
          Sometimes +0m
        </Text>
      </View>

      <View className="flex-row gap-2.5">
        {steps.map((step) => (
          <View
            key={step.caption}
            className="flex-1 items-center gap-1.5 rounded-2xl border px-2 py-3"
            style={{ backgroundColor: step.bg, borderColor: step.border }}>
            <Icon name={step.icon} size={17} color={step.iconColor} />
            <Text variant="mono" color={step.color}>
              {step.value}
            </Text>
            <Text variant="micro" color={t.textSecondary} numberOfLines={1}>
              {step.caption}
            </Text>
          </View>
        ))}
      </View>

      <Text variant="meta" color={t.textSecondary} style={{ lineHeight: 19 }}>
        You commit to a comfortable duration—no intimidating timer ahead of time. While you work,
        Awhile gently adds a little extra (or keeps it at zero) and reveals the real total only
        after you finish.
      </Text>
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
    progress.value = withRepeat(withTiming(1, { duration: 5800, easing: Easing.linear }), -1);
    return () => {
      cancelAnimation(dash);
      cancelAnimation(progress);
    };
  }, [reduced, dash, progress]);

  const waveProps = useAnimatedProps(() => ({ strokeDashoffset: dash.value }));
  const travellerProps = useAnimatedProps(() => ({
    cx: interpolate(
      progress.value,
      [0, 0.21, 0.43, 0.62, 0.8, 0.91, 1],
      [10, 68, 130, 185, 236, 266, 290],
      Extrapolation.CLAMP
    ),
    cy: interpolate(
      progress.value,
      [0, 0.21, 0.43, 0.62, 0.8, 0.91, 1],
      [62, 46, 28, 27, 16, 19, 38],
      Extrapolation.CLAMP
    ),
  }));

  return (
    <View
      className="gap-3.5 rounded-3xl border p-5"
      style={{ backgroundColor: t.surface, borderColor: withAlpha(t.outlineVariant, 0.55) }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Icon name="activity" size={16} color={t.accent} />
          <Text variant="micro" uppercase color={t.accent}>
            How human focus moves
          </Text>
        </View>
        <Text variant="meta" color={t.textSecondary}>
          Flow &amp; momentum
        </Text>
      </View>

      <View
        className="rounded-2xl px-3 pb-2.5 pt-3"
        style={{
          backgroundColor: t.surfaceLow,
          borderColor: withAlpha(t.outlineVariant, 0.45),
          borderWidth: 1,
        }}>
        <Svg viewBox="0 0 300 92" style={{ width: '100%', height: 92 }} fill="none">
          <Defs>
            <LinearGradient id="flowArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={t.brandPine} stopOpacity={0.26} />
              <Stop offset="1" stopColor={t.brandPine} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Line
            x1={8}
            y1={64}
            x2={292}
            y2={64}
            stroke={withAlpha(t.outlineVariant, 0.5)}
            strokeWidth={1}
            strokeDasharray="3 4"
          />
          <Line
            x1={130}
            y1={10}
            x2={130}
            y2={66}
            stroke={withAlpha(t.outlineVariant, 0.4)}
            strokeWidth={1}
            strokeDasharray="2 4"
          />
          <Line
            x1={236}
            y1={10}
            x2={236}
            y2={66}
            stroke={withAlpha(t.brandApricot, 0.3)}
            strokeWidth={1}
            strokeDasharray="2 4"
          />
          <Path
            d="M 10 62 C 52 60, 82 32, 130 28 C 172 24, 198 34, 236 16 C 258 8, 276 24, 290 38 L 290 64 L 10 64 Z"
            fill="url(#flowArea)"
          />
          <AnimatedPath
            d="M 10 62 C 52 60, 82 32, 130 28 C 172 24, 198 34, 236 16 C 258 8, 276 24, 290 38"
            stroke={t.accent}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeDasharray={380}
            fill="none"
            animatedProps={waveProps}
          />
          <Circle cx={10} cy={62} r={3.5} fill={t.surface} stroke={t.accent} strokeWidth={2} />
          <Circle cx={130} cy={28} r={4} fill={t.surface} stroke={t.accent} strokeWidth={2} />
          <Circle
            cx={236}
            cy={16}
            r={4.5}
            fill={t.surface}
            stroke={t.brandApricot}
            strokeWidth={2.2}
          />
          <Circle cx={290} cy={38} r={3.5} fill={t.accent} />
          <AnimatedCircle r={4.5} fill={t.brandApricot} animatedProps={travellerProps} />
          <SvgText
            x={10}
            y={82}
            textAnchor="start"
            fill={t.textSecondary}
            fontSize={9.5}
            fontWeight="600">
            Settle in
          </SvgText>
          <SvgText
            x={130}
            y={82}
            textAnchor="middle"
            fill={t.accent}
            fontSize={9.5}
            fontWeight="600">
            Deep flow
          </SvgText>
          <SvgText
            x={236}
            y={82}
            textAnchor="middle"
            fill={t.accentSecondary}
            fontSize={9.5}
            fontWeight="600">
            Final surge
          </SvgText>
        </Svg>
      </View>

      <Text variant="meta" color={t.textSecondary} style={{ lineHeight: 19 }}>
        The hardest part of focus is starting. Once your brain settles into flow—and feels the
        finish line drawing near—motivation naturally climbs, making extra focus feel effortless.
      </Text>
    </View>
  );
}

function BurnoutWaveCard() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const dash = useSharedValue(reduced ? 0 : 380);
  const progress = useSharedValue(0);
  const pulse = useSharedValue(0.35);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(dash);
      cancelAnimation(progress);
      cancelAnimation(pulse);
      dash.value = 0;
      progress.value = 0;
      pulse.value = 0.45;
      return;
    }
    dash.value = withTiming(0, { duration: 1900, easing: Easing.out(Easing.cubic) });
    progress.value = withRepeat(withTiming(1, { duration: 6400, easing: Easing.linear }), -1);
    pulse.value = withRepeat(
      withTiming(0.75, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    return () => {
      cancelAnimation(dash);
      cancelAnimation(progress);
      cancelAnimation(pulse);
    };
  }, [reduced, dash, progress, pulse]);

  const waveProps = useAnimatedProps(() => ({ strokeDashoffset: dash.value }));
  const thresholdProps = useAnimatedProps(() => ({ strokeOpacity: pulse.value }));
  const travellerProps = useAnimatedProps(() => ({
    cx: interpolate(
      progress.value,
      [0, 0.23, 0.46, 0.6, 0.75, 0.88, 1],
      [10, 75, 140, 179, 220, 256, 290],
      Extrapolation.CLAMP
    ),
    cy: interpolate(
      progress.value,
      [0, 0.23, 0.46, 0.6, 0.75, 0.88, 1],
      [58, 42, 28, 41, 54, 44.5, 32],
      Extrapolation.CLAMP
    ),
  }));

  return (
    <View
      className="gap-3.5 rounded-3xl border p-5"
      style={{ backgroundColor: t.surface, borderColor: withAlpha(t.outlineVariant, 0.55) }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Icon name="heart" size={16} color={t.accentSecondary} />
          <Text variant="micro" uppercase color={t.accentSecondary}>
            Burnout &amp; mental recovery
          </Text>
        </View>
        <Text variant="meta" color={t.textSecondary}>
          Protected rhythm
        </Text>
      </View>

      <View
        className="rounded-2xl px-3 pb-2.5 pt-3"
        style={{
          backgroundColor: t.surfaceLow,
          borderColor: withAlpha(t.outlineVariant, 0.45),
          borderWidth: 1,
        }}>
        <Svg viewBox="0 0 300 92" style={{ width: '100%', height: 92 }} fill="none">
          <Defs>
            <LinearGradient id="burnoutArea" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={t.brandApricot} stopOpacity={0.22} />
              <Stop offset="1" stopColor={t.brandApricot} stopOpacity={0} />
            </LinearGradient>
          </Defs>

          {/* Soft overload zone above the fatigue threshold */}
          <Rect
            x={8}
            y={8}
            width={284}
            height={20}
            rx={6}
            fill={withAlpha(t.danger, t.isDark ? 0.12 : 0.08)}
          />
          <SvgText x={14} y={21} textAnchor="start" fill={t.danger} fontSize={8.5} fontWeight="600">
            Fatigue zone
          </SvgText>

          {/* Pulsing threshold line */}
          <AnimatedPath
            d="M 8 28 L 292 28"
            stroke={t.danger}
            strokeWidth={1.3}
            strokeDasharray="4 4"
            fill="none"
            animatedProps={thresholdProps}
          />

          {/* Faded unguarded overload path */}
          <Path
            d="M 140 28 C 175 14, 225 11, 286 17"
            stroke={withAlpha(t.danger, 0.35)}
            strokeWidth={1.5}
            strokeDasharray="3 4"
            fill="none"
          />

          {/* Sustainable curve with rest & recovery */}
          <Path
            d="M 10 58 C 55 56, 95 28, 140 28 C 168 28, 190 54, 220 54 C 246 54, 266 36, 290 32 L 290 64 L 10 64 Z"
            fill="url(#burnoutArea)"
          />
          <AnimatedPath
            d="M 10 58 C 55 56, 95 28, 140 28 C 168 28, 190 54, 220 54 C 246 54, 266 36, 290 32"
            stroke={t.accentSecondary}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeDasharray={380}
            fill="none"
            animatedProps={waveProps}
          />

          <Circle cx={140} cy={28} r={4} fill={t.surface} stroke={t.danger} strokeWidth={2} />
          <Circle cx={220} cy={54} r={4} fill={t.surface} stroke={t.accent} strokeWidth={2} />
          <AnimatedCircle r={4.5} fill={t.accent} animatedProps={travellerProps} />

          <SvgText
            x={10}
            y={82}
            textAnchor="start"
            fill={t.textSecondary}
            fontSize={9.5}
            fontWeight="600">
            Sustained
          </SvgText>
          <SvgText
            x={140}
            y={82}
            textAnchor="middle"
            fill={t.danger}
            fontSize={9.5}
            fontWeight="600">
            Eases off
          </SvgText>
          <SvgText
            x={220}
            y={82}
            textAnchor="middle"
            fill={t.accent}
            fontSize={9.5}
            fontWeight="600">
            Rest
          </SvgText>
          <SvgText
            x={290}
            y={82}
            textAnchor="end"
            fill={t.textSecondary}
            fontSize={9.5}
            fontWeight="600">
            Fresh
          </SvgText>
        </Svg>
      </View>

      <Text variant="meta" color={t.textSecondary} style={{ lineHeight: 19 }}>
        Pushing without breaks drains focus fast. Awhile watches for heavy stretches and how blocks
        feel—automatically dialing back and suggesting rest before burnout hits.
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

function previewTokens(choice: ThemeChoice, systemDark: boolean) {
  if (choice === 'system') {
    const system = systemDark ? TOKENS.dark : TOKENS.light;
    return {
      background: system.surfaceContainer,
      border: system.outlineVariant,
      accent: system.accent,
      dot: system.brandApricot,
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
  const scheme = useColorScheme();
  const tokens = previewTokens(choice, scheme === 'dark');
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
  const isDesktop = useIsDesktop();
  const pageWidth = isDesktop ? 520 : width;
  const scrollRef = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollX = useSharedValue(0);
  const currentPage = useSharedValue(0);

  const enter = (delay: number) => (reduced ? undefined : FadeInDown.delay(delay).duration(320));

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
        style={isDesktop ? { maxWidth: pageWidth, alignSelf: 'center', width: '100%' } : undefined}
        className="flex-1">
        <View style={{ width: pageWidth }} className="flex-1">
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 24,
              paddingTop: 32,
              paddingBottom: 36,
            }}>
            <View className="gap-7">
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
                    size={13}
                    color={t.isDark ? t.accentSecondary : '#6A2600'}
                  />
                  <Text variant="micro" color={t.isDark ? t.accentSecondary : '#6A2600'}>
                    Focus timer
                  </Text>
                </View>
              </Animated.View>

              <Animated.View entering={enter(100)}>
                <IntroHero />
              </Animated.View>

              <Animated.View entering={enter(160)} className="gap-2.5">
                <Text variant="title">Focus now. Stay a little longer.</Text>
                <Text variant="body" color={t.textSecondary} style={{ lineHeight: 22 }}>
                  Built on human psychology—Awhile gently stretches your momentum once you&apos;re
                  in the zone, with hard limits and full rest protection.
                </Text>
              </Animated.View>

              <Animated.View entering={enter(220)}>
                <HowItWorksCard />
              </Animated.View>

              <Animated.View entering={enter(280)}>
                <FocusWaveCard />
              </Animated.View>

              <Animated.View entering={enter(340)}>
                <BurnoutWaveCard />
              </Animated.View>

              <Animated.View entering={enter(380)} className="flex-row gap-3">
                <View
                  className="flex-1 gap-2 rounded-2xl border p-4"
                  style={{
                    backgroundColor: t.surfaceLow,
                    borderColor: withAlpha(t.outlineVariant, 0.55),
                  }}>
                  <View className="flex-row items-center justify-between">
                    <Icon name="shield" size={17} color={t.accent} />
                    <Text variant="micro" color={t.accent}>
                      Capped
                    </Text>
                  </View>
                  <Text variant="label" color={t.text}>
                    Firm limits &amp; hard stops
                  </Text>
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
                </View>

                <View
                  className="flex-1 gap-2 rounded-2xl border p-4"
                  style={{
                    backgroundColor: t.surfaceLow,
                    borderColor: withAlpha(t.outlineVariant, 0.55),
                  }}>
                  <View className="flex-row items-center justify-between">
                    <Icon name="sliders" size={17} color={t.accentSecondary} />
                    <Text variant="micro" color={t.accentSecondary}>
                      Adapts
                    </Text>
                  </View>
                  <Text variant="label" color={t.text}>
                    Learns your pace
                  </Text>
                  <EqualizerBars />
                </View>
              </Animated.View>
            </View>
          </ScrollView>
        </View>

        <View style={{ width: pageWidth }} className="flex-1">
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 24,
              paddingTop: 40,
              paddingBottom: 24,
            }}>
            <View className="gap-6">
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

              <Animated.View entering={enter(300)} className="gap-2">
                <SectionLabel>Completion</SectionLabel>
                <ToggleRow
                  label="Completion tune"
                  sublabel="Play a short, happy tune when a block ends."
                  value={prefs.sound}
                  onValueChange={(sound) => {
                    if (!sound) stopChime();
                    useAppStore.getState().patchPrefs({ sound });
                  }}
                />
              </Animated.View>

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

      <View
        style={isDesktop ? { maxWidth: pageWidth, alignSelf: 'center', width: '100%' } : undefined}
        className="gap-5 px-6 pb-8 pt-6">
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
