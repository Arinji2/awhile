import { useEffect, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { DUR, EASE_OUT } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';
import { useKeyboardHeight } from './useKeyboardHeight';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  onClosed: (nonce: number) => void;
  nonce: number;
  title?: string;
  centered?: boolean;
  children: ReactNode;
}

export function Sheet({
  visible,
  onClose,
  onClosed,
  nonce,
  title,
  centered = false,
  children,
}: SheetProps) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const reduced = useReducedMotionPref();
  const { height: windowHeight } = useWindowDimensions();
  const [panelHeight, setPanelHeight] = useState(0);
  const progress = useSharedValue(0);
  const keyboardLift = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      if (panelHeight > 0) {
        progress.value = reduced ? 1 : withTiming(1, { duration: 220, easing: EASE_OUT });
      }
      return;
    }
    progress.value = withTiming(0, { duration: reduced ? 0 : DUR.fast }, (finished) => {
      if (finished) scheduleOnRN(onClosed, nonce);
    });
  }, [visible, panelHeight, reduced, progress, onClosed, nonce]);

  useEffect(() => {
    keyboardLift.value = reduced
      ? keyboard
      : withTiming(keyboard, { duration: 180, easing: EASE_OUT });
  }, [keyboard, reduced, keyboardLift]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  const panelStyle = useAnimatedStyle(() => {
    if (centered) {
      return {
        opacity: progress.value,
        transform: [{ translateY: reduced ? 0 : (1 - progress.value) * 16 }],
      };
    }
    const enterOffset = reduced ? 0 : (1 - progress.value) * Math.max(panelHeight, 1);
    return { transform: [{ translateY: enterOffset - keyboardLift.value }] };
  });

  const handleLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    if (next !== panelHeight) setPanelHeight(next);
  };

  return (
    <View
      style={StyleSheet.absoluteFill}
      className={centered ? 'items-center justify-center px-6' : 'justify-end'}>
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
        onLayout={handleLayout}
        style={[
          panelStyle,
          {
            backgroundColor: t.surface,
            maxHeight: windowHeight * 0.9,
            paddingBottom: centered ? 20 : insets.bottom + 16,
          },
        ]}
        className={
          centered ? 'w-full max-w-sm rounded-3xl px-5 pt-4' : 'w-full rounded-t-3xl px-5 pt-3'
        }>
        {centered ? null : (
          <View
            className="mb-3 h-1 w-10 self-center rounded-full"
            style={{ backgroundColor: t.border }}
          />
        )}
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 4 }}>
          {title ? (
            <Text variant="heading" className="mb-4">
              {title}
            </Text>
          ) : null}
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}
