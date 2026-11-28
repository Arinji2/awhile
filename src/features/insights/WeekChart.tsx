import { useEffect } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { MS } from '@/core/constants';
import { formatDuration } from '@/core/format';
import { weekSeries, type DailyMap } from '@/core/stats';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface BarProps {
  x: number;
  width: number;
  height: number;
  bottom: number;
  index: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

function Bar({ x, width, height, bottom, index, fill, stroke, strokeWidth }: BarProps) {
  const reduced = useReducedMotionPref();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = reduced ? 1 : withDelay(index * 35, withTiming(1, { duration: 250 }));
  }, [index, reduced, progress]);

  const animatedProps = useAnimatedProps(() => {
    const barHeight = Math.max(0, height * progress.value);
    return { height: barHeight, y: bottom - barHeight };
  });

  return (
    <AnimatedRect
      x={x}
      width={width}
      rx={width / 2}
      ry={width / 2}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      animatedProps={animatedProps}
    />
  );
}

interface WeekChartProps {
  daily: DailyMap;
  weekStart: number;
  todayKey: string;
  selected: number | null;
  onSelect: (index: number) => void;
}

export function WeekChart({ daily, weekStart, todayKey, selected, onSelect }: WeekChartProps) {
  const { t } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const width = Math.min(376, Math.max(280, screenWidth - 40));
  const chartHeight = 168;
  const bottom = 142;
  const top = 12;
  const plotHeight = bottom - top;
  const barWidth = 30;
  const column = width / 7;
  const entries = weekSeries(daily, weekStart);
  const focusOf = (dayKey: string) => daily.get(dayKey)?.focusMs ?? 0;
  const totalMs = entries.reduce((sum, entry) => sum + focusOf(entry.dayKey), 0);
  const maxMs = Math.max(MS.minute * 30, ...entries.map((entry) => focusOf(entry.dayKey)));

  return (
    <View style={{ width }}>
      <View className="flex-row items-center justify-between">
        <Text variant="meta" color={t.accent}>
          {selected !== null && entries[selected]
            ? `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][selected] ?? ''} · ${formatDuration(
                focusOf(entries[selected]?.dayKey ?? '')
              )} · ${daily.get(entries[selected]?.dayKey ?? '')?.blockCount ?? 0} blocks`
            : 'Tap a day to inspect'}
        </Text>
        <Text variant="micro" color={t.textSecondary}>
          {formatDuration(totalMs)} total
        </Text>
      </View>
      <View className="mt-2">
        <Svg width={width} height={chartHeight + 24}>
          {[0, 0.5, 1].map((fraction) => {
            const y = bottom - fraction * plotHeight;
            return (
              <Line
                key={fraction}
                x1={0}
                x2={width}
                y1={y}
                y2={y}
                stroke={t.outlineVariant}
                strokeWidth={1}
                opacity={0.6}
              />
            );
          })}
          {entries.map((entry, index) => {
            const focusMs = focusOf(entry.dayKey);
            const active = focusMs > 0;
            const selectedDay = selected === index;
            const today = entry.dayKey === todayKey;
            const barHeight = active ? Math.max(8, (focusMs / maxMs) * plotHeight) : 8;
            const x = column * index + (column - barWidth) / 2;
            return (
              <Bar
                key={`bar-${entry.dayKey}`}
                x={x}
                width={barWidth}
                height={barHeight}
                bottom={bottom}
                index={index}
                fill={active ? (selectedDay ? t.accent : t.surfaceVariant) : t.surfaceHighest}
                stroke={selectedDay || today ? t.secondaryContainer : 'none'}
                strokeWidth={selectedDay || today ? 2 : 0}
              />
            );
          })}
          {entries.map((entry, index) => (
            <SvgText
              key={`label-${entry.dayKey}`}
              x={column * index + column / 2}
              y={chartHeight + 12}
              fill={
                selected === index ? t.accent : entry.dayKey === todayKey ? t.text : t.textSecondary
              }
              fontSize={11}
              textAnchor="middle">
              {DAY_LABELS[index] ?? ''}
            </SvgText>
          ))}
        </Svg>
        <View className="absolute left-0 right-0 flex-row" style={{ height: chartHeight }}>
          {entries.map((entry, index) => (
            <Pressable
              key={`hit-${entry.dayKey}`}
              accessibilityRole="button"
              accessibilityLabel={`${DAY_LABELS[index] ?? ''} ${formatDuration(focusOf(entry.dayKey))}`}
              accessibilityState={{ selected: selected === index }}
              onPress={() => onSelect(index)}
              className="flex-1"
            />
          ))}
        </View>
      </View>
    </View>
  );
}
