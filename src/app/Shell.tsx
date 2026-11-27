import { useCallback } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { FocusFlow } from '@/features/focus/FocusFlow';
import { HomeScreen } from '@/features/focus/HomeScreen';
import { InsightsScreen } from '@/features/insights/InsightsScreen';
import { useFlow } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TabBar } from './TabBar';
import { useBackHandler } from './useBackHandler';

const TAB_TITLES = { focus: 'Focus', insights: 'Insights', settings: 'Settings' } as const;

export function Shell() {
  const { t } = useTheme();
  const flow = useFlow();
  const tab = useUiStore((state) => state.tab);
  const reduced = useReducedMotionPref();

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
  const exiting = reduced ? undefined : FadeOut.duration(DUR.fast);

  if (flow.kind !== 'idle') return <FocusFlow />;

  return (
    <View className="flex-1" style={{ backgroundColor: t.background }}>
      <Animated.View key={tab} className="flex-1" entering={entering} exiting={exiting}>
        {tab === 'focus' ? (
          <HomeScreen />
        ) : tab === 'insights' ? (
          <InsightsScreen />
        ) : (
          <Screen>
            <View className="flex-1 justify-center">
              <Text variant="title">{TAB_TITLES[tab]}</Text>
            </View>
          </Screen>
        )}
      </Animated.View>
      <TabBar />
    </View>
  );
}
