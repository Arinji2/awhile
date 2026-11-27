import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useFlow } from '@/store/selectors';
import { DUR } from '@/theme/motion';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { BreakScreen } from './BreakScreen';
import { ReadyScreen } from './ReadyScreen';
import { ResultScreen } from './ResultScreen';
import { SummaryScreen } from './SummaryScreen';
import { TimerScreen } from './TimerScreen';

export function FocusFlow() {
  const flow = useFlow();
  const reduced = useReducedMotionPref();

  let screen;
  switch (flow.kind) {
    case 'block':
      screen = <TimerScreen />;
      break;
    case 'result':
      screen = <ResultScreen />;
      break;
    case 'break':
      screen = <BreakScreen />;
      break;
    case 'ready':
      screen = <ReadyScreen />;
      break;
    case 'summary':
      screen = <SummaryScreen />;
      break;
    case 'idle':
      screen = null;
      break;
  }

  return (
    <View className="flex-1">
      <Animated.View
        key={flow.kind}
        className="flex-1"
        entering={reduced ? undefined : FadeIn.duration(DUR.base)}
        exiting={reduced ? undefined : FadeOut.duration(DUR.fast)}>
        {screen}
      </Animated.View>
    </View>
  );
}
