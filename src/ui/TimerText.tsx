import { Text as RNText, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

interface TimerTextProps {
  value: string;
  size: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

const DIGIT_EM = 0.6;
const COLON_EM = 0.3;

/**
 * Each character lives in its own fixed-width slot, so digits never shift as
 * the clock counts down or as the hidden extension is revealed.
 */
export function TimerText({ value, size, color, style }: TimerTextProps) {
  const { t } = useTheme();
  const chars = value.split('');
  const emWidth = chars.reduce((sum, char) => sum + (char === ':' ? COLON_EM : DIGIT_EM), 0);
  const fontSize = Math.max(12, Math.floor((size * 0.72 * 0.95) / Math.max(emWidth, 1)));

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, style]}>
      {chars.map((char, index) => (
        <RNText
          key={`${index}-${char}`}
          maxFontSizeMultiplier={1}
          style={{
            width: fontSize * (char === ':' ? COLON_EM : DIGIT_EM),
            textAlign: 'center',
            fontFamily: 'SplineSansMono-600',
            fontSize,
            fontWeight: '600',
            letterSpacing: 0,
            color: color ?? t.text,
            fontVariant: ['tabular-nums'],
          }}>
          {char}
        </RNText>
      ))}
    </View>
  );
}
