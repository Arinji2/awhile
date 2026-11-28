import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { LABEL_MAX_LENGTH } from '@/core/constants';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';

interface LabelSheetProps {
  value: string;
  onSave: (label: string) => void;
}

export function LabelSheet({ value, onSave }: LabelSheetProps) {
  const { t } = useTheme();
  const [draft, setDraft] = useState(value);

  return (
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
      <Button label="Save" onPress={() => onSave(draft)} />
    </View>
  );
}
