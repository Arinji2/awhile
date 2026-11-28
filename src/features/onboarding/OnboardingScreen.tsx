import { useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ThemeChoice } from '@/core/types';
import { ensurePermission } from '@/services/notifications';
import { usePrefs } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { useUiStore } from '@/store/uiStore';
import { TOKENS } from '@/theme/tokens';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

const PAGE_COUNT = 2;
const THEMES: readonly { key: ThemeChoice; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'colorful', label: 'Colorful' },
];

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
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [page, setPage] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const scrollX = useSharedValue(0);
  const currentPage = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
      const next = Math.max(0, Math.min(PAGE_COUNT - 1, Math.round(event.contentOffset.x / width)));
      if (next !== currentPage.value) {
        currentPage.value = next;
        scheduleOnRN(setPage, next);
      }
    },
  });

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(PAGE_COUNT - 1, next));
    currentPage.value = clamped;
    setPage(clamped);
    scrollRef.current?.scrollTo({ x: clamped * width, animated: !reduced });
  };

  const finish = async () => {
    setFinishing(true);
    await ensurePermission();
    useAppStore.getState().patchPrefs({ onboarded: true });
    useUiStore.getState().setTab('focus');
  };

  const dotStyle = (index: number) => ({
    width: index === page ? 20 : 8,
    backgroundColor: index === page ? t.accent : t.border,
  });

  return (
    <Screen padded={false}>
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        className="flex-1">
        <View style={{ width }} className="gap-6 px-6 pt-10">
          <Text variant="label" color={t.accent}>
            awhile
          </Text>
          <View className="gap-4">
            <Text variant="title">A little more, when you&apos;re in the flow.</Text>
            <Text variant="body" color={t.textSecondary}>
              Awhile is a personal timer, not a study monitor. Your sessions stay on this device,
              and it never watches what you do.
            </Text>
            <Text variant="body" color={t.textSecondary}>
              Surprise Extension is on by default: a little extra time may quietly be added, with no
              alert at your planned end. You can switch it off any time.
            </Text>
          </View>
        </View>

        <View style={{ width }} className="gap-6 px-6 pt-10">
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
        </View>
      </Animated.ScrollView>

      <View className="gap-5 px-6 pb-6 pt-3">
        <View className="h-2 flex-row items-center justify-center gap-2">
          {Array.from({ length: PAGE_COUNT }, (_, index) => (
            <View key={index} className="h-2 rounded-full" style={dotStyle(index)} />
          ))}
        </View>
        {page === 0 ? (
          <Button label="Continue" onPress={() => goTo(1)} />
        ) : (
          <Button
            label="Start my first block"
            loading={finishing}
            onPress={() => {
              void finish();
            }}
          />
        )}
      </View>
    </Screen>
  );
}
