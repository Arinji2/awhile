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
    <View className="gap-0.5">
      <Text variant="meta">{label}</Text>
      {variant === 'primary' ? (
        <Text variant="title" numeric>
          {display}
        </Text>
      ) : variant === 'delta' ? (
        <Text variant="heading" numeric color={t.accent}>
          {display}
        </Text>
      ) : (
        <Text variant="heading" numeric>
          {display}
        </Text>
      )}
    </View>
  );
}
