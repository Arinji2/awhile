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
  isToday: boolean;
  accent: string;
  stroke: string;
}

function Bar({ x, width, height, bottom, index, isToday, accent, stroke }: BarProps) {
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
      rx={6}
      ry={6}
      fill={isToday ? 'none' : accent}
      stroke={isToday ? accent : 'none'}
      strokeWidth={isToday ? 2 : 0}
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
  const barWidth = 26;
  const column = width / 7;
  const entries = weekSeries(daily, weekStart);
  const maxMs = Math.max(MS.minute * 30, ...entries.map((entry) => entry.summary.focusMs));

  return (
    <View style={{ width }}>
      <View>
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
            const summary = daily.get(entry.dayKey);
            const focusMs = summary?.focusMs ?? 0;
            const barHeight = focusMs > 0 ? (focusMs / maxMs) * plotHeight : 4;
            const x = column * index + (column - barWidth) / 2;
            return (
              <Bar
                key={entry.dayKey}
                x={x}
                width={barWidth}
                height={barHeight}
                bottom={bottom}
                index={index}
                isToday={entry.dayKey === todayKey}
                accent={selected === index ? t.accent : t.surfaceVariant}
                stroke={t.secondaryContainer}
              />
            );
          })}
          {entries.map((entry, index) => (
            <SvgText
              key={`label-${entry.dayKey}`}
              x={column * index + column / 2}
              y={chartHeight + 12}
              fill={entry.dayKey === todayKey ? t.text : t.textSecondary}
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
              accessibilityLabel={`${DAY_LABELS[index] ?? ''} ${formatDuration(
                daily.get(entry.dayKey)?.focusMs ?? 0
              )}`}
              accessibilityState={{ selected: selected === index }}
              onPress={() => onSelect(index)}
              className="flex-1"
            />
          ))}
        </View>
      </View>
      <View className="mt-1 min-h-6">
        {selected !== null && entries[selected] ? (
          <Text variant="meta" color={t.text}>
            {`${DAY_LABELS[selected] ?? ''} · ${formatDuration(
              daily.get(entries[selected]?.dayKey ?? '')?.focusMs ?? 0
            )} · ${daily.get(entries[selected]?.dayKey ?? '')?.blockCount ?? 0} blocks`}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
