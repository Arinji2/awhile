import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { useKeyboardHeight } from './useKeyboardHeight';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const reduced = useReducedMotionPref();
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (visible) {
      const frame = requestAnimationFrame(() => setMounted(true));
      progress.value = withTiming(1, { duration: reduced ? 0 : DUR.base });
      return () => cancelAnimationFrame(frame);
    }
    progress.value = withTiming(0, { duration: reduced ? 0 : DUR.fast }, (finished) => {
      if (finished) runOnJS(setMounted)(false);
    });
    return undefined;
  }, [visible, reduced, progress]);

  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => subscription.remove();
  }, [visible, onClose]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: reduced ? [] : [{ translateY: (1 - progress.value) * 40 }],
  }));

  if (!mounted) return null;

  const bottom = keyboard > 0 ? keyboard : insets.bottom;

  return (
    <View style={StyleSheet.absoluteFill} className="justify-end">
      <Animated.View style={[StyleSheet.absoluteFill, scrimStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: t.scrim }]}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={[panelStyle, { backgroundColor: t.surface, paddingBottom: bottom + 16 }]}
        className="max-h-[90%] rounded-t-3xl px-5 pt-3">
        <View
          className="mb-3 h-1 w-10 self-center rounded-full"
          style={{ backgroundColor: t.border }}
        />
        {title ? (
          <Text variant="heading" className="mb-4">
            {title}
          </Text>
        ) : null}
        {children}
      </Animated.View>
    </View>
  );
}
