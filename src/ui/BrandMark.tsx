import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

export function BrandMark({ size = 24 }: { size?: number }) {
  const { t } = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <Path
          d="M23.5 14A9.5 9.5 0 1 1 18.2 5.45"
          stroke={t.accent}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        <Circle cx={21.5} cy={7.5} r={2.5} fill={t.brandApricot} />
      </Svg>
      <Text variant="heading">awhile</Text>
    </View>
  );
}
