import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

type ScreenEdge = 'top' | 'bottom';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ScreenEdge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
}

export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'bottom'],
  style,
  contentContainerStyle,
  keyboardShouldPersistTaps = 'handled',
}: ScreenProps) {
  const { t } = useTheme();
  const insets = useSafeAreaInsets();
  const colorful = t.name === 'colorful';
  const containerStyle: StyleProp<ViewStyle> = [
    {
      backgroundColor: colorful ? 'transparent' : t.background,
      paddingTop: edges.includes('top') ? insets.top : 0,
      paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    },
    style,
  ];

  const backdrop = colorful ? (
    <Svg
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      viewBox="0 0 390 844"
      preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="colorful-screen" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FCE8DC" />
          <Stop offset="0.45" stopColor="#FCE3DF" />
          <Stop offset="1" stopColor="#DBE5DE" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={390} height={844} fill="url(#colorful-screen)" />
    </Svg>
  ) : null;

  if (scroll) {
    return (
      <View className={padded ? 'flex-1 px-5' : 'flex-1'} style={containerStyle}>
        {backdrop}
        <ScrollView
          contentContainerStyle={[{ flexGrow: 1 }, contentContainerStyle]}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
    );
  }

  return (
    <View className={padded ? 'flex-1 px-5' : 'flex-1'} style={containerStyle}>
      {backdrop}
      {children}
    </View>
  );
}
