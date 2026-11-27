import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';

import { LABEL_MAX_LENGTH } from '@/core/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';

interface LabelSheetProps {
  visible: boolean;
  value: string;
  onClose: () => void;
  onSave: (label: string) => void;
}

export function LabelSheet({ visible, value, onClose, onSave }: LabelSheetProps) {
  const { t } = useTheme();
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (!visible) return undefined;
    const frame = requestAnimationFrame(() => setDraft(value));
    return () => cancelAnimationFrame(frame);
  }, [visible, value]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Session label">
      <View className="gap-5 pb-2">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Biology, project work…"
          placeholderTextColor={t.textSecondary}
          maxLength={LABEL_MAX_LENGTH}
          returnKeyType="done"
          autoFocus
          accessibilityLabel="Session label"
          style={{ backgroundColor: t.surfaceSubtle, color: t.text }}
          className="h-[52px] rounded-2xl px-4 text-base"
        />
        <Button
          label="Save"
          onPress={() => {
            onSave(draft);
            onClose();
          }}
        />
      </View>
    </Sheet>
  );
}
