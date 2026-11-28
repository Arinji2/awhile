import { ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?:
    'check' | 'chevron-left' | 'chevron-right' | 'arrow-right' | 'x' | 'play' | 'pause' | 'share';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
  accessibilityLabel,
}: ButtonProps) {
  const { t } = useTheme();
  const isDisabled = disabled || loading;

  const colors: Record<ButtonVariant, { background: string; border: string; text: string }> = {
    primary: {
      background: t.primaryFill,
      border: t.isDark ? 'rgba(144, 212, 185, 0.3)' : t.primaryFill,
      text: t.onAccent,
    },
    secondary: { background: t.surfaceVariant, border: t.outlineVariant, text: t.text },
    outline: { background: 'transparent', border: t.outlineVariant, text: t.text },
    text: { background: 'transparent', border: 'transparent', text: t.accent },
    danger: { background: t.error, border: t.error, text: t.onError },
  };
  const c = colors[variant];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        {
          backgroundColor: c.background,
          borderColor: variant === 'primary' ? t.inversePrimary : c.border,
          borderWidth: variant === 'outline' || variant === 'secondary' ? 1 : 0,
          borderBottomWidth: variant === 'primary' ? 2 : 0,
        },
        style,
      ]}
      className={
        variant === 'text'
          ? 'min-h-12 flex-row items-center justify-center gap-2 rounded-full px-3'
          : 'h-14 flex-row items-center justify-center gap-2 rounded-full px-5'
      }>
      {loading ? (
        <ActivityIndicator size="small" color={c.text} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} color={c.text} /> : null}
          <Text variant="label" color={c.text} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </PressableScale>
  );
}
