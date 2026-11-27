import { View } from 'react-native';

import type { ImportSelection } from '@/services/dataIO';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';

type ImportData = Extract<ImportSelection, { ok: true }>;

interface ImportSheetProps {
  visible: boolean;
  selection: ImportData | null;
  onClose: () => void;
  onMerge: () => void;
  onReplace: () => void;
}

export function ImportSheet({ visible, selection, onClose, onMerge, onReplace }: ImportSheetProps) {
  const { t } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Import data">
      <View className="gap-4 pb-2">
        <Text variant="body" color={t.textSecondary}>
          {selection === null
            ? ''
            : `Found ${selection.summary.sessions} sessions, ${selection.summary.blocks} blocks and ${selection.summary.breaks} breaks.`}
        </Text>
        {selection !== null && selection.droppedBlocks > 0 ? (
          <Text variant="meta" color={t.textSecondary}>
            {selection.droppedBlocks} blocks were skipped because their session was missing.
          </Text>
        ) : null}
        <Button label="Merge with current data" variant="secondary" onPress={onMerge} />
        <Button label="Replace current data" variant="danger" onPress={onReplace} />
        <Button label="Cancel" variant="text" onPress={onClose} />
      </View>
    </Sheet>
  );
}
