import { useCallback } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { FocusFlow } from '@/features/focus/FocusFlow';
import { HomeScreen } from '@/features/focus/HomeScreen';
import { InsightsScreen } from '@/features/insights/InsightsScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { useFlow } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { TabBar } from './TabBar';
import { useIsDesktop } from '@/ui/useIsDesktop';
import { DesktopShell } from './DesktopShell';
import { useBackHandler } from './useBackHandler';

export function Shell() {
  const { t } = useTheme();
  const flow = useFlow();
  const tab = useUiStore((state) => state.tab);
  const reduced = useReducedMotionPref();
  const isDesktop = useIsDesktop();

  const handleBack = useCallback(() => {
    if (flow.kind !== 'idle') return true;
    if (tab !== 'focus') {
      useUiStore.getState().setTab('focus');
      return true;
    }
    return false;
  }, [flow.kind, tab]);
  useBackHandler(true, handleBack);

  const entering = reduced ? undefined : FadeIn.duration(DUR.base);

  if (isDesktop) return <DesktopShell />;
  if (flow.kind !== 'idle') return <FocusFlow />;

  return (
    <View className="flex-1" style={{ backgroundColor: t.background }}>
      <Animated.View key={tab} style={{ flex: 1 }} entering={entering}>
        {tab === 'focus' ? (
          <HomeScreen />
        ) : tab === 'insights' ? (
          <InsightsScreen />
        ) : (
          <SettingsScreen />
        )}
      </Animated.View>
      <TabBar />
    </View>
  );
}
