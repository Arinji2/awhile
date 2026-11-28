import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const tab = useUiStore((state) => state.tab);
  const setTab = useUiStore((state) => state.setTab);

  return (
    <View
      style={{
        backgroundColor: t.surfaceLowest,
        borderColor: t.outlineVariant,
        paddingHorizontal: 12,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 8),
      }}
      className="border-t">
      <View className="h-14 flex-row gap-2">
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
              style={{ backgroundColor: selected ? t.surfaceVariant : 'transparent' }}
              className="flex-1 items-center justify-center gap-0.5 rounded-full">
              <Icon name={item.icon} size={20} color={color} />
              <Text variant="micro" color={color}>
                {item.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
