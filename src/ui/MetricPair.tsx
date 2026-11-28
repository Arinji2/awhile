import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

interface MetricPairProps {
  label: string;
  value: string;
  variant?: 'primary' | 'secondary' | 'delta';
}

export function MetricPair({ label, value, variant = 'secondary' }: MetricPairProps) {
  const { t } = useTheme();
  const display = variant === 'delta' && !value.startsWith('+') ? `+${value}` : value;
  return (
    <View className="gap-1">
      <Text variant="meta" color={t.textSecondary} uppercase>
        {label}
      </Text>
      {variant === 'primary' ? (
        <Text variant="monoLarge" numeric color={t.accent}>
          {display}
        </Text>
      ) : variant === 'delta' ? (
        <Text variant="mono" numeric color={t.accentSecondary}>
          {display}
        </Text>
      ) : (
        <Text variant="mono" numeric>
          {display}
        </Text>
      )}
    </View>
  );
}
