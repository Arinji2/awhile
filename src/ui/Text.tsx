import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

export type TextVariant =
  | 'timer'
  | 'display'
  | 'title'
  | 'heading'
  | 'body'
  | 'label'
  | 'meta'
  | 'micro'
  | 'mono'
  | 'monoLarge';

const VARIANTS: Record<TextVariant, TextStyle> = {
  timer: {
    fontFamily: 'SplineSansMono-600',
    fontSize: 56,
    lineHeight: 64,
    fontWeight: '600',
    letterSpacing: -1.5,
  },
  display: {
    fontFamily: 'Alatsi',
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '400',
    letterSpacing: -0.3,
  },
  title: {
    fontFamily: 'Alatsi',
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '400',
    letterSpacing: -0.2,
  },
  heading: {
    fontFamily: 'InstrumentSans-600',
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: 'InstrumentSans-400',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
  },
  label: {
    fontFamily: 'InstrumentSans-600',
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
  },
  meta: {
    fontFamily: 'InstrumentSans-500',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  micro: {
    fontFamily: 'InstrumentSans-600',
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  mono: {
    fontFamily: 'SplineSansMono-500',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  monoLarge: {
    fontFamily: 'SplineSansMono-600',
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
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
  const defaultColor = variant === 'meta' || variant === 'micro' ? t.textSecondary : t.text;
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
