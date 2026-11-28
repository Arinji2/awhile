import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { useDevStore, type DevTone, type DevEvent } from '@/store/devStore';
import { Icon } from './Icon';
import { Text } from './Text';

const TONE_ICON: Record<DevTone, 'info' | 'shuffle' | 'activity' | 'check-circle'> = {
  info: 'info',
  accent: 'shuffle',
  warn: 'activity',
  success: 'check-circle',
};

function timeLabel(at: number): string {
  const date = new Date(at);
  return `${date.getHours().toString().padStart(2, '0')}:${date
    .getMinutes()
    .toString()
    .padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
}

function EventToast({ event }: { event: DevEvent }) {
  const { t } = useTheme();
  const reduced = useReducedMotionPref();
  const color =
    event.tone === 'warn'
      ? t.danger
      : event.tone === 'accent'
        ? t.accentSecondary
        : event.tone === 'success'
          ? t.success
          : t.accent;

  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(220)}
      exiting={reduced ? undefined : FadeOut.duration(160)}
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: color,
        backgroundColor: t.surfaceLowest,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}>
      <Icon name={TONE_ICON[event.tone]} size={16} color={color} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="label" color={color} numberOfLines={1}>
            {event.title}
          </Text>
          <Text variant="micro" color={t.textSecondary}>
            {timeLabel(event.at)}
          </Text>
        </View>
        <Text variant="meta" color={t.text} numberOfLines={2}>
          {event.detail}
        </Text>
      </View>
    </Animated.View>
  );
}

export function DevOverlay() {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const enabled = useDevStore((state) => state.enabled);
  const events = useDevStore((state) => state.events);

  if (!enabled) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View
        className="flex-row items-center gap-1.5 rounded-full px-3 py-1"
        style={{
          position: 'absolute',
          left: 16,
          top: insets.top + 8,
          backgroundColor: t.primaryFill,
        }}>
        <Icon name="activity" size={13} color={t.onAccent} />
        <Text variant="micro" color={t.onAccent}>
          DEV
        </Text>
      </View>
      <View
        style={{
          position: 'absolute',
          right: 16,
          top: insets.top + 8,
          width: Math.min(320, width - 32),
          gap: 6,
        }}>
        <View className="flex-row items-center justify-between px-1">
          <Text variant="micro" color={t.textSecondary}>
            DEV INSPECTOR · LIVE
          </Text>
          <Text variant="micro" color={t.textSecondary}>
            shake to hide
          </Text>
        </View>
        {events
          .slice(-3)
          .reverse()
          .map((event) => (
            <EventToast key={event.id} event={event} />
          ))}
      </View>
    </View>
  );
}
