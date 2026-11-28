import { View, useWindowDimensions } from 'react-native';

import { useFlow } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';
import { BrandMark } from '@/ui/BrandMark';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Text } from '@/ui/Text';
import { FocusFlow } from '@/features/focus/FocusFlow';
import { HomeScreen } from '@/features/focus/HomeScreen';
import { InsightsScreen } from '@/features/insights/InsightsScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';

const NAV = [
  { key: 'focus', label: 'Focus', icon: 'clock' },
  { key: 'insights', label: 'Insights', icon: 'bar-chart-2' },
  { key: 'settings', label: 'Settings', icon: 'sliders' },
] as const;

export function DesktopShell() {
  const { t } = useTheme();
  const { width } = useWindowDimensions();
  const tab = useUiStore((state) => state.tab);
  const setTab = useUiStore((state) => state.setTab);
  const flow = useFlow();
  const mainWidth = Math.min(960, width - 320);
  const title =
    flow.kind !== 'idle' ? 'Focus session' : NAV.find((item) => item.key === tab)?.label;

  return (
    <View className="flex-1 flex-row" style={{ backgroundColor: t.background }}>
      <View
        className="justify-between px-5 py-6"
        style={{
          width: 248,
          backgroundColor: t.surfaceLowest,
          borderRightWidth: 1,
          borderRightColor: t.outlineVariant,
        }}>
        <View className="gap-8">
          <BrandMark />
          <View className="gap-2">
            {NAV.map((item) => {
              const selected = tab === item.key && flow.kind === 'idle';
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
                  className="h-12 flex-row items-center gap-3 rounded-full px-4">
                  <Icon name={item.icon} size={20} color={color} />
                  <Text variant="label" color={color}>
                    {item.label}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
        <View
          className="gap-2 rounded-3xl border p-4"
          style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
          <Icon name="shield" size={18} color={t.accent} />
          <Text variant="meta" color={t.textSecondary}>
            Private by default. No account, no analytics, no monitoring.
          </Text>
        </View>
      </View>

      <View className="flex-1" style={{ minWidth: 0 }}>
        <View
          className="h-[72px] flex-row items-center justify-between px-8"
          style={{ borderBottomWidth: 1, borderBottomColor: t.outlineVariant }}>
          <View className="gap-0.5">
            <Text variant="heading">{title}</Text>
            <Text variant="meta" color={t.textSecondary}>
              {flow.kind === 'idle' ? 'A calm, local-first focus timer' : 'Stay with the block'}
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <Icon name="lock" size={16} color={t.accent} />
            <Text variant="meta" color={t.textSecondary}>
              Stays on this device
            </Text>
          </View>
        </View>

        <View className="flex-1 items-center p-8">
          <View style={{ width: mainWidth, flex: 1, maxWidth: 960, minWidth: 0 }}>
            {flow.kind !== 'idle' ? (
              <FocusFlow />
            ) : tab === 'focus' ? (
              <HomeScreen />
            ) : tab === 'insights' ? (
              <InsightsScreen />
            ) : (
              <SettingsScreen />
            )}
          </View>
        </View>
      </View>
    </View>
  );
}
