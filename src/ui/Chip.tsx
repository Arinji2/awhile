import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function Chip({ label, selected, onPress, disabled = false }: ChipProps) {
  const { t } = useTheme();

  return (
    <PressableScale
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        backgroundColor: selected ? t.primaryFill : t.surfaceContainer,
        borderColor: selected ? t.inversePrimary : t.outlineVariant,
        borderWidth: 1,
        borderBottomWidth: selected ? 2 : 1,
        borderRadius: 999,
      }}
      className="h-11 flex-row items-center justify-center rounded-full px-4">
      {selected ? <Icon name="check" size={16} color={t.onAccent} /> : null}
      <Text
        variant="label"
        color={selected ? t.onAccent : t.text}
        style={selected ? { marginLeft: 4 } : undefined}>
        {label}
      </Text>
    </PressableScale>
  );
}
