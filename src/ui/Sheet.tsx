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
      style={[
        StyleSheet.absoluteFill,
        centered
          ? { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }
          : { justifyContent: 'flex-end' },
      ]}>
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
            width: '100%',
            backgroundColor: t.surfaceLowest,
            borderColor: t.outlineVariant,
            maxHeight: windowHeight * 0.9,
            paddingHorizontal: 24,
          },
          centered
            ? {
                maxWidth: 384,
                borderWidth: 1,
                borderRadius: 24,
                paddingTop: 16,
                paddingBottom: 20,
              }
            : {
                borderTopWidth: 1,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                paddingTop: 12,
                paddingBottom: insets.bottom + 24,
              },
        ]}>
        {centered ? null : (
          <View
            className="mb-3 h-1 w-10 self-center rounded-full"
            style={{ backgroundColor: t.outlineVariant }}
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
