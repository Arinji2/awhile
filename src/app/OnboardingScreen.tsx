import { useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { ThemeChoice } from '@/core/types';
import { tap } from '@/services/haptics';
import { usePrefs } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { DUR } from '@/theme/motion';
import { TOKENS } from '@/theme/tokens';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

const PAGE_COUNT = 3;
const THEMES: readonly { key: ThemeChoice; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'colorful', label: 'Colorful' },
];

interface DragStart {
  x: number;
  page: number;
  width: number;
}

function setTranslate(value: SharedValue<number>, next: number): void {
  value.value = next;
}

function Swatches({ choice }: { choice: ThemeChoice }) {
  const tokens = TOKENS[choice === 'system' ? 'light' : choice];
  return (
    <View className="flex-row gap-1">
      <View className="h-4 w-4 rounded-full" style={{ backgroundColor: tokens.background }} />
      <View className="h-4 w-4 rounded-full" style={{ backgroundColor: tokens.accent }} />
      <View className="h-4 w-4 rounded-full" style={{ backgroundColor: tokens.surface }} />
    </View>
  );
}

export function OnboardingScreen() {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const prefs = usePrefs();
  const [page, setPage] = useState(0);
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<DragStart | null>(null);
  const translate = useSharedValue(0);

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(PAGE_COUNT - 1, next));
    setPage(clamped);
    setTranslate(translate, withTiming(-clamped * width, { duration: reduced ? 0 : DUR.base }));
  };

  const handleTouchStart = (event: GestureResponderEvent) => {
    setDrag({ x: event.nativeEvent.pageX, page, width });
  };

  const handleTouchMove = (event: GestureResponderEvent) => {
    if (drag === null) return;
    const dx = event.nativeEvent.pageX - drag.x;
    if (Math.abs(dx) < 8) return;
    setTranslate(translate, -drag.page * drag.width + dx);
  };

  const handleTouchEnd = (event: GestureResponderEvent) => {
    if (drag === null) return;
    const dx = event.nativeEvent.pageX - drag.x;
    let next = drag.page;
    if (dx < -drag.width * 0.2) next += 1;
    else if (dx > drag.width * 0.2) next -= 1;
    setDrag(null);
    if (next !== page) goTo(next);
    else setTranslate(translate, withTiming(-page * width, { duration: reduced ? 0 : DUR.fast }));
  };

  const animatedStyle = useAnimatedStyle(() => ({
    width: width * PAGE_COUNT,
    transform: [{ translateX: translate.value }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    setWidth(measured);
    setTranslate(translate, -page * measured);
  };

  const chooseExtension = (enabled: boolean) => {
    tap();
    useAppStore.getState().patchPrefs({ extensionEnabled: enabled });
    goTo(2);
  };

  const finish = () => {
    useAppStore.getState().patchPrefs({ onboarded: true });
    useUiStore.getState().setTab('focus');
  };

  return (
    <Screen>
      <View className="flex-1">
        <View
          className="mt-4"
          onLayout={handleLayout}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}>
          <Animated.View style={[animatedStyle, { flexDirection: 'row' }]}>
            <View style={{ width }} className="gap-5">
              <Text variant="label" color={t.accent}>
                awhile
              </Text>
              <View className="gap-4">
                <Text variant="title">A little more, when you&apos;re in the flow.</Text>
                <Text variant="body" color={t.textSecondary}>
                  Awhile is a personal timer, not a study monitor. Your sessions stay on this
                  device, and it never watches what you do.
                </Text>
              </View>
              <Button label="Continue" onPress={() => goTo(1)} />
            </View>

            <View style={{ width }} className="gap-5">
              <Text variant="label" color={t.accent}>
                awhile
              </Text>
              <View className="gap-4">
                <Text variant="title">Some blocks may quietly keep going.</Text>
                <Text variant="body" color={t.textSecondary}>
                  You choose a planned time. If Surprise Extension is on, a small, capped extra time
                  may be added — and you won&apos;t hear an alert at your planned time. You&apos;ll
                  be notified when the block actually ends. Pause or finish whenever you like, set a
                  hard stop, or switch it off.
                </Text>
              </View>
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Button label="Turn it on" onPress={() => chooseExtension(true)} />
                </View>
                <View className="flex-1">
                  <Button
                    label="Keep it off"
                    variant="secondary"
                    onPress={() => chooseExtension(false)}
                  />
                </View>
              </View>
            </View>

            <View style={{ width }} className="gap-5">
              <Text variant="label" color={t.accent}>
                awhile
              </Text>
              <View className="gap-4">
                <Text variant="title">Pick a look.</Text>
                <View className="flex-row flex-wrap gap-3">
                  {THEMES.map((item) => {
                    const selected = prefs.theme === item.key;
                    return (
                      <PressableScale
                        key={item.key}
                        haptic
                        accessibilityRole="radio"
                        accessibilityLabel={item.label}
                        accessibilityState={{ selected }}
                        onPress={() => useAppStore.getState().patchPrefs({ theme: item.key })}
                        style={{
                          backgroundColor: selected ? t.accentSoft : t.surface,
                          borderColor: selected ? t.accent : t.border,
                        }}
                        className="w-[46%] items-center gap-2 rounded-2xl border px-3 py-4">
                        <Swatches choice={item.key} />
                        <Text variant="meta" color={selected ? t.accent : t.text}>
                          {item.label}
                        </Text>
                      </PressableScale>
                    );
                  })}
                </View>
              </View>
              <Button label="Start my first block" onPress={finish} />
            </View>
          </Animated.View>
        </View>

        <View className="mt-auto flex-row items-center justify-center gap-2 pb-6">
          {Array.from({ length: PAGE_COUNT }, (_, index) => (
            <View
              key={index}
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: index === page ? t.accent : t.border }}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}
