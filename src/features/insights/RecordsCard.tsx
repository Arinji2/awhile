import { View } from 'react-native';

import { formatDuration } from '@/core/format';
import { records, type DailyMap } from '@/core/stats';
import type { FocusBlockRecord } from '@/core/types';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

interface RecordsCardProps {
  blocks: readonly FocusBlockRecord[];
  daily: DailyMap;
}

export function RecordsCard({ blocks, daily }: RecordsCardProps) {
  const { t } = useTheme();
  const r = records(blocks, daily);
  const rows = [
    { label: 'Longest block', value: formatDuration(r.longestBlockMs) },
    { label: 'Best day', value: formatDuration(r.bestDayMs) },
    { label: 'Total blocks', value: String(r.totalBlocks) },
    { label: 'Total tracked', value: formatDuration(r.totalFocusMs) },
  ];

  return (
    <View className="gap-4 rounded-3xl p-5" style={{ backgroundColor: t.surface }}>
      <Text variant="label">Personal reference</Text>
      {rows.map((row) => (
        <View key={row.label} className="flex-row items-center justify-between gap-4">
          <Text variant="meta" color={t.textSecondary} numberOfLines={2} style={{ flexShrink: 1 }}>
            {row.label}
          </Text>
          <Text variant="label" numeric numberOfLines={1} style={{ flexShrink: 0 }}>
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}
