import { View } from 'react-native';

import type { ImportSummary } from '@/store/sheetStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';

interface ImportSheetProps {
  summary: ImportSummary;
  droppedBlocks: number;
  onClose: () => void;
  onMerge: () => void;
  onReplace: () => void;
}

export function ImportSheet({
  summary,
  droppedBlocks,
  onClose,
  onMerge,
  onReplace,
}: ImportSheetProps) {
  const { t } = useTheme();
  return (
    <View className="gap-4 pb-2">
      <Text variant="body" color={t.textSecondary}>
        Found {summary.sessions} sessions, {summary.blocks} blocks and {summary.breaks} breaks.
      </Text>
      {droppedBlocks > 0 ? (
        <Text variant="meta" color={t.textSecondary}>
          {droppedBlocks} blocks were skipped because their session was missing.
        </Text>
      ) : null}
      <Button label="Merge with current data" variant="secondary" onPress={onMerge} />
      <Button label="Replace current data" variant="danger" onPress={onReplace} />
      <Button label="Cancel" variant="text" onPress={onClose} />
    </View>
  );
}
