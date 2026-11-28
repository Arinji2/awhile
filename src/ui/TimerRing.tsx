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

export type RingPhase = 'idle' | 'focus' | 'paused' | 'overtime' | 'complete';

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
  const stroke = Math.min(8, Math.max(6, size * 0.03));
  const pad = stroke * 1.6 + 2;
  const outer = size + pad * 2;
  const center = outer / 2;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcProgress = isExternal ? progress : internal;

  const haloOpacity = useSharedValue(0);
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
    const target = phase === 'overtime' ? 0.45 : 0;
    haloOpacity.value = reduced ? target : withTiming(target, { duration: 400 });
  }, [phase, reduced, haloOpacity]);

  useEffect(() => {
    const target = phase === 'paused' ? 0.5 : 1;
    arcOpacity.value = reduced ? target : withTiming(target, { duration: DUR.fast });
  }, [phase, reduced, arcOpacity]);

  useEffect(() => {
    const target = phase === 'complete' ? 1 : 0;
    completeMix.value = reduced ? target : withTiming(target, { duration: 300 });
  }, [phase, reduced, completeMix]);

  const arcProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - arcProgress.value),
    opacity: arcOpacity.value,
    stroke: interpolateColor(completeMix.value, [0, 1], [t.accent, t.success]),
  }));

  const haloProps = useAnimatedProps(() => ({
    opacity: haloOpacity.value,
  }));

  return (
    <View
      accessible
      accessibilityRole="timer"
      accessibilityLabel={accessibilityLabel}
      accessibilityLiveRegion="none"
      style={{ width: outer, height: outer }}>
      <Svg width={outer} height={outer}>
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius + stroke * 1.6}
          fill="none"
          stroke={t.accentSecondary}
          strokeWidth={2}
          animatedProps={haloProps}
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={t.border}
          strokeWidth={stroke}
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={[circumference, circumference]}
          transform={`rotate(-90 ${center} ${center})`}
          animatedProps={arcProps}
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
