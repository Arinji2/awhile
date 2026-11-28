import { useRef, useState, type ComponentProps } from 'react';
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
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';

type IconName = ComponentProps<typeof Icon>['name'];

const PAGE_COUNT = 2;
const THEMES: readonly { key: ThemeChoice; label: string; icon: IconName }[] = [
  { key: 'system', label: 'System', icon: 'monitor' },
  { key: 'light', label: 'Light', icon: 'sun' },
  { key: 'dark', label: 'Dark', icon: 'moon' },
  { key: 'colorful', label: 'Colorful', icon: 'star' },
];
const THEME_ROWS = [THEMES.slice(0, 2), THEMES.slice(2, 4)];

function Brand() {
  const { t } = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <View
        className="h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: t.accentSoft }}>
        <Icon name="clock" size={17} color={t.accent} />
      </View>
      <Text variant="label" color={t.accent}>
        awhile
      </Text>
    </View>
  );
}

function HeroGraphic() {
  const { t } = useTheme();
  return (
    <View style={{ width: 220, height: 154, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 132,
          height: 132,
          borderRadius: 66,
          backgroundColor: t.surface,
          borderColor: t.border,
          borderWidth: 10,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="clock" size={48} color={t.accent} />
      </View>
      <View
        style={{
          position: 'absolute',
          top: 4,
          right: 22,
          width: 46,
          height: 46,
          borderRadius: 23,
          backgroundColor: t.accentSoft,
          borderColor: t.accent,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="plus-circle" size={23} color={t.accent} />
      </View>
      <View
        style={{
          position: 'absolute',
          bottom: 4,
          left: 22,
          width: 46,
          height: 46,
          borderRadius: 23,
          backgroundColor: t.surfaceSubtle,
          borderColor: t.border,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name="shield" size={21} color={t.textSecondary} />
      </View>
      <View style={{ position: 'absolute', top: 2, left: 14 }}>
        <Icon name="star" size={16} color={t.accent} />
      </View>
    </View>
  );
}

function FeatureCard({ icon, title, caption }: { icon: IconName; title: string; caption: string }) {
  const { t } = useTheme();
  return (
    <View
      className="min-h-20 flex-1 gap-2 rounded-2xl border p-3"
      style={{ backgroundColor: t.surface, borderColor: t.border }}>
      <View
        className="h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: t.accentSoft }}>
        <Icon name={icon} size={16} color={t.accent} />
      </View>
      <Text variant="meta" numberOfLines={1}>
        {title}
      </Text>
      <Text variant="micro" color={t.textSecondary} numberOfLines={2}>
        {caption}
      </Text>
    </View>
  );
}

function ThemePreview({ choice }: { choice: ThemeChoice }) {
  const tokens = TOKENS[choice === 'system' ? 'light' : choice];
  return (
    <View
      style={{
        width: 78,
        height: 48,
        borderRadius: 10,
        backgroundColor: tokens.background,
        borderColor: tokens.border,
        borderWidth: 1,
        padding: 6,
      }}>
      <View
        style={{
          height: 5,
          width: 26,
          borderRadius: 3,
          backgroundColor: tokens.text,
          opacity: 0.45,
        }}
      />
      <View
        style={{
          marginTop: 5,
          width: 22,
          height: 22,
          borderRadius: 11,
          borderColor: tokens.accent,
          borderWidth: 3,
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: 6,
          bottom: 6,
          width: 26,
          height: 7,
          borderRadius: 4,
          backgroundColor: tokens.accent,
        }}
      />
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
        <View style={{ width }} className="flex-1 gap-5 px-6 pb-6 pt-8">
          <Brand />
          <HeroGraphic />
          <View className="gap-3">
            <Text variant="heading">A little more, when you&apos;re in the flow.</Text>
            <Text variant="body" color={t.textSecondary}>
              A personal timer, not a study monitor. Sessions stay on this device.
            </Text>
            <Text variant="body" color={t.textSecondary}>
              Surprise Extension is on: extra time arrives quietly in small bits. No alert at your
              planned end — you&apos;ll see the total when the block ends.
            </Text>
          </View>
          <View className="mt-auto flex-row gap-2">
            <FeatureCard icon="clock" title="Just a timer" caption="No monitoring" />
            <FeatureCard icon="plus-circle" title="Quiet extras" caption="Added along the way" />
            <FeatureCard icon="shield" title="Private" caption="On this device" />
          </View>
        </View>

        <View style={{ width }} className="flex-1 gap-5 px-6 pb-6 pt-8">
          <Brand />
          <View className="gap-2">
            <Text variant="heading">Pick a look.</Text>
            <Text variant="body" color={t.textSecondary}>
              Choose how Awhile feels. Change it any time in Settings.
            </Text>
          </View>
          <View className="gap-3">
            {THEME_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} className="flex-row gap-3">
                {row.map((item) => {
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
                        borderWidth: 1,
                      }}
                      className="min-h-28 flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-3">
                      {selected ? (
                        <View className="absolute right-2 top-2">
                          <Icon name="check" size={16} color={t.accent} />
                        </View>
                      ) : null}
                      <ThemePreview choice={item.key} />
                      <View className="flex-row items-center gap-1">
                        <Icon
                          name={item.icon}
                          size={13}
                          color={selected ? t.accent : t.textSecondary}
                        />
                        <Text variant="meta" color={selected ? t.accent : t.text}>
                          {item.label}
                        </Text>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
            ))}
          </View>
          <View
            className="mt-auto flex-row items-center gap-2 rounded-2xl p-3"
            style={{ backgroundColor: t.surfaceSubtle }}>
            <Icon name="lock" size={18} color={t.accent} />
            <Text variant="meta" color={t.textSecondary} numberOfLines={2}>
              No account. No analytics. Just your timer.
            </Text>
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
