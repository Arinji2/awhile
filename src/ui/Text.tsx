import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

export type TextVariant = 'timer' | 'title' | 'heading' | 'body' | 'label' | 'meta' | 'micro';

const VARIANTS: Record<TextVariant, TextStyle> = {
  timer: { fontSize: 64, fontWeight: '500', letterSpacing: -1 },
  title: { fontSize: 28, fontWeight: '600', letterSpacing: -0.4 },
  heading: { fontSize: 19, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' },
  label: { fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 13, fontWeight: '500' },
  micro: { fontSize: 11, fontWeight: '500', letterSpacing: 1 },
};

interface TextProps extends RNTextProps {
  variant?: TextVariant;
  numeric?: boolean;
  color?: string;
  uppercase?: boolean;
}

export function Text({
  variant = 'body',
  numeric = false,
  color,
  uppercase = false,
  style,
  ...rest
}: TextProps) {
  const { t } = useTheme();
  const variantStyle = VARIANTS[variant];
  const defaultColor = variant === 'meta' ? t.textSecondary : t.text;
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={variant === 'timer' ? 1.15 : 1.4}
      style={[
        variantStyle,
        { color: color ?? defaultColor },
        numeric ? { fontVariant: ['tabular-nums'] } : null,
        uppercase ? { textTransform: 'uppercase' } : null,
        style,
      ]}
    />
  );
}
