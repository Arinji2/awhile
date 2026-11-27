import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface BannerProps {
  message: string;
  tone?: 'info' | 'warn';
  actionLabel?: string;
  onAction?: () => void;
}

export function Banner({ message, tone = 'info', actionLabel, onAction }: BannerProps) {
  const { t } = useTheme();
  const accent = tone === 'warn' ? t.danger : t.accent;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: tone === 'warn' ? t.surfaceSubtle : t.accentSoft,
        borderColor: accent,
      }}
      className="flex-row items-start gap-3 rounded-2xl border px-4 py-3">
      <View className="pt-0.5">
        <Icon name={tone === 'warn' ? 'alert-circle' : 'info'} size={17} color={accent} />
      </View>
      <View className="flex-1 gap-1">
        <Text variant="meta" color={t.text}>
          {message}
        </Text>
        {actionLabel && onAction ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            className="min-h-12 justify-center self-start">
            <Text variant="label" color={accent}>
              {actionLabel}
            </Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}
