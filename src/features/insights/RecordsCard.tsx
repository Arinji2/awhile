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
    <View
      className="gap-3 rounded-3xl border p-4"
      style={{ backgroundColor: t.surfaceLowest, borderColor: t.outlineVariant }}>
      <Text variant="heading">Personal reference</Text>
      <View className="flex-row flex-wrap gap-3">
        {rows.map((row, index) => (
          <View
            key={row.label}
            className="w-[46%] gap-1 rounded-2xl p-3"
            style={{
              backgroundColor: t.surfaceLow,
              borderColor: t.outlineVariant,
              borderWidth: 1,
            }}>
            <Text variant="micro" color={t.textSecondary} numberOfLines={2}>
              {row.label}
            </Text>
            <Text variant="mono" numeric color={index === rows.length - 1 ? t.accent : t.text}>
              {row.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
