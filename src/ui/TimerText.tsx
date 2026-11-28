import type { StyleProp, TextStyle } from 'react-native';

import { Text } from './Text';

interface TimerTextProps {
  value: string;
  size: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

const fontSizeFor = (size: number, length: number): number => {
  if (length <= 5) return Math.round(size * 0.24);
  if (length === 6) return Math.round(size * 0.21);
  return Math.round(size * 0.18);
};

export function TimerText({ value, size, color, style }: TimerTextProps) {
  return (
    <Text
      variant="timer"
      numeric
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
      color={color}
      style={[
        { width: '100%', textAlign: 'center', fontSize: fontSizeFor(size, value.length) },
        style,
      ]}>
      {value}
    </Text>
  );
}
