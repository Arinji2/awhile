import { useCallback, useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { useUiStore } from '@/store/uiStore';

const ITEMS = [
  { key: 'focus', label: 'Focus', icon: 'clock' },
  { key: 'insights', label: 'Insights', icon: 'bar-chart-2' },
  { key: 'settings', label: 'Settings', icon: 'sliders' },
] as const;

export function TabBar() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const tab = useUiStore((state) => state.tab);
  const setTab = useUiStore((state) => state.setTab);
  const [width, setWidth] = useState(0);
  const position = useSharedValue(
    Math.max(
      0,
      ITEMS.findIndex((item) => item.key === tab)
    )
  );

  useEffect(() => {
    const index = Math.max(
      0,
      ITEMS.findIndex((item) => item.key === tab)
    );
    position.value = withTiming(index, { duration: reduced ? 0 : DUR.base });
  }, [tab, reduced, position]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: width / 3,
    transform: [{ translateX: position.value * (width / 3) }],
  }));

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  }, []);

  return (
    <View
      style={{
        backgroundColor: t.surface,
        borderTopColor: t.border,
        paddingBottom: insets.bottom,
      }}
      className="border-t">
      <View className="h-16 flex-row" onLayout={handleLayout}>
        <Animated.View
          pointerEvents="none"
          style={[
            indicatorStyle,
            {
              position: 'absolute',
              backgroundColor: t.accentSoft,
              top: 8,
              bottom: 8,
              left: 0,
              borderRadius: 999,
            },
          ]}
        />
        {ITEMS.map((item) => {
          const selected = tab === item.key;
          const color = selected ? t.accent : t.textSecondary;
          return (
            <PressableScale
              key={item.key}
              haptic
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected }}
              onPress={() => setTab(item.key)}
              className="min-h-12 flex-1 items-center justify-center gap-1">
              <Icon name={item.icon} size={20} color={color} />
              <Text variant="meta" color={color}>
                {item.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
