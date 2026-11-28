import { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { Text } from './Text';

interface ToastProps {
  message: string;
  tone?: 'info' | 'warn';
  visible: boolean;
  onHidden: () => void;
}

export function Toast({ message, tone = 'info', visible, onHidden }: ToastProps) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      progress.value = reduced ? 1 : withTiming(1, { duration: DUR.base });
      return;
    }
    progress.value = withTiming(0, { duration: reduced ? 0 : DUR.base }, (finished) => {
      if (finished) scheduleOnRN(onHidden);
    });
  }, [visible, reduced, progress, onHidden]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 12 }],
  }));

  const accent = tone === 'warn' ? t.danger : t.accent;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: insets.bottom + 80,
        alignItems: 'center',
        paddingHorizontal: 20,
      }}>
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          style,
          {
            maxWidth: Math.min(360, width - 40),
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: accent,
            backgroundColor: t.surface,
            paddingHorizontal: 18,
            paddingVertical: 12,
          },
        ]}>
        <Icon name={tone === 'warn' ? 'alert-circle' : 'check'} size={18} color={accent} />
        <Text variant="meta" color={t.text} numberOfLines={2} style={{ flexShrink: 1 }}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}
