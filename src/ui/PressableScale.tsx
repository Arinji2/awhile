import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { tap } from '@/services/haptics';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';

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
  const [pressed, setPressed] = useState(false);

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true);
        if (haptic) tap();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        style,
        pressed && !disabled
          ? reduced
            ? { opacity: 0.88 }
            : { opacity: 0.88, transform: [{ scale: 0.97 }] }
          : null,
        disabled ? { opacity: 0.45 } : null,
      ]}>
      {children}
    </Pressable>
  );
}
