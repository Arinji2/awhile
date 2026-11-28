import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedProps,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const GAP_FRACTION = 0.135;
const SPARK_ANGLE = (-24 * Math.PI) / 180;

export type RingPhase = 'idle' | 'focus' | 'paused' | 'complete';

interface TimerRingProps {
  size: number;
  progress: number | SharedValue<number>;
  phase: RingPhase;
  accessibilityLabel: string;
  animationMs?: number;
  children?: ReactNode;
}

export function TimerRing({
  size,
  progress,
  phase,
  accessibilityLabel,
  animationMs = 1000,
  children,
}: TimerRingProps) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const isExternal = typeof progress !== 'number';
  const internal = useSharedValue(typeof progress === 'number' ? progress : 0);
  const initialized = useRef(false);
  const stroke = Math.min(14, Math.max(8, size * 0.055));
  const pad = stroke * 1.1 + 4;
  const outer = size + pad * 2;
  const center = outer / 2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashLength = circumference * (1 - GAP_FRACTION);
  const arcProgress = isExternal ? progress : internal;
  // Sit just outside the stroke so the spark's vertical position lands on the
  // circle's radius line while its x stays centred in the open gap.
  const sparkRadius = radius + stroke * 0.12;
  const sparkX = center + sparkRadius * Math.cos(SPARK_ANGLE);
  const sparkY = center + sparkRadius * Math.sin(SPARK_ANGLE);
  const rotation = `rotate(-45 ${center} ${center})`;

  const arcOpacity = useSharedValue(1);
  const completeMix = useSharedValue(0);

  useEffect(() => {
    if (isExternal) return;
    const target = typeof progress === 'number' ? progress : 0;
    if (!initialized.current) {
      initialized.current = true;
      internal.value = target;
      return;
    }
    internal.value = reduced
      ? target
      : withTiming(target, { duration: animationMs, easing: Easing.linear });
  }, [progress, isExternal, reduced, animationMs, internal]);

  useEffect(() => {
    const target = phase === 'paused' ? 0.6 : 1;
    arcOpacity.value = reduced ? target : withTiming(target, { duration: DUR.fast });
  }, [phase, reduced, arcOpacity]);

  useEffect(() => {
    const target = phase === 'complete' ? 1 : 0;
    completeMix.value = reduced ? target : withTiming(target, { duration: 300 });
  }, [phase, reduced, completeMix]);

  const arcProps = useAnimatedProps(() => ({
    strokeDasharray: `${Math.max(1, dashLength * arcProgress.value)} ${circumference}`,
    opacity: arcOpacity.value,
    stroke: interpolateColor(completeMix.value, [0, 1], [t.accent, t.success]),
  }));

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={accessibilityLabel}
      accessibilityLiveRegion="none"
      style={{ width: outer, height: outer }}>
      <Svg width={outer} height={outer}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={t.surfaceVariant}
          strokeWidth={stroke}
          strokeDasharray={`${dashLength} ${circumference}`}
          strokeLinecap="round"
          transform={rotation}
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          transform={rotation}
          animatedProps={arcProps}
        />
        <Circle
          cx={sparkX}
          cy={sparkY}
          r={Math.max(3, stroke * 0.5)}
          fill={t.brandApricot}
          transform={rotation}
        />
      </Svg>
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View style={{ width: size * 0.72, alignItems: 'center', justifyContent: 'center' }}>
          {children}
        </View>
      </View>
    </View>
  );
}
