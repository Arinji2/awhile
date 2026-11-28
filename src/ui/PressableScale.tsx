import { useRef, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { cssInterop } from 'nativewind';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { tap } from '@/services/haptics';
import { SPRING_PRESS } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
cssInterop(AnimatedPressable, { className: 'style' });

interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
}

export function PressableScale({
  children,
  style,
  haptic = false,
  disabled = false,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotionPref();
  const pressed = useSharedValue(0);
  const hapticSent = useRef(false);

  const animatedStyle = useAnimatedStyle(() => {
    const scale = reduced ? 1 : 1 - pressed.value * 0.03;
    const opacity = disabled ? 0.45 : 1 - pressed.value * 0.08;
    return { transform: [{ scale }], opacity };
  });

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        pressed.value = reduced ? withTiming(1, { duration: 90 }) : withSpring(1, SPRING_PRESS);
        if (haptic && !hapticSent.current) {
          tap();
          hapticSent.current = true;
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = reduced ? withTiming(0, { duration: 90 }) : withSpring(0, SPRING_PRESS);
        hapticSent.current = false;
        onPressOut?.(event);
      }}
      style={[style, animatedStyle]}>
      {children}
    </AnimatedPressable>
  );
}
