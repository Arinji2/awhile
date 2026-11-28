import { useEffect } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { MS } from '@/core/constants';
import { formatDuration } from '@/core/format';
import { weekSeries, type DailyMap, type WeekEntry } from '@/core/stats';
import { useReducedMotionPref } from '@/theme/useReducedMotionPref';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/ui/Text';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const focusOf = (entry: WeekEntry): number => entry.summary.focusMs;

interface BarProps {
  x: number;
  width: number;
  height: number;
  bottom: number;
  index: number;
  isToday: boolean;
  fill: string;
  stroke: string;
  marker?: string;
}

function Bar({ x, width, height, bottom, index, isToday, fill, stroke, marker }: BarProps) {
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
    <>
      <AnimatedRect
        x={x}
        width={width}
        rx={6}
        ry={6}
        fill={fill}
        stroke={stroke}
        strokeWidth={isToday ? 2 : 0}
        animatedProps={animatedProps}
      />
      {marker ? (
        <Circle
          cx={x + width / 2}
          cy={bottom - height - 8}
          r={3.5}
          fill={marker}
          opacity={reduced ? 1 : 0.9}
        />
      ) : null}
    </>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <Text variant="micro">{label}</Text>
    </View>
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
  const maxMs = Math.max(MS.minute * 30, ...entries.map(focusOf));

  let peakIndex = -1;
  entries.forEach((entry, index) => {
    if (peakIndex === -1 || focusOf(entry) > focusOf(entries[peakIndex] ?? entry)) {
      if (focusOf(entry) > 0) peakIndex = index;
    }
  });

  return (
    <View style={{ width }}>
      <View>
        <Svg width={width} height={chartHeight + 40}>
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
            const focusMs = focusOf(entry);
            const barHeight = focusMs > 0 ? (focusMs / maxMs) * plotHeight : 4;
            const x = column * index + (column - barWidth) / 2;
            const isToday = entry.dayKey === todayKey;
            const isSelected = selected === index;
            const isPeak = index === peakIndex && !isSelected;
            const fill = isSelected
              ? t.accent
              : isPeak
                ? t.accentSecondary
                : focusMs > 0
                  ? t.surfaceVariant
                  : t.surfaceHighest;
            const marker = isSelected ? t.brandApricot : isPeak ? t.accentSecondary : undefined;
            return (
              <Bar
                key={`bar-${entry.dayKey}`}
                x={x}
                width={barWidth}
                height={barHeight}
                bottom={bottom}
                index={index}
                isToday={isToday}
                fill={fill}
                stroke={isToday ? t.secondaryContainer : 'none'}
                marker={marker}
              />
            );
          })}
          {entries.map((entry, index) => {
            return (
              <SvgText
                key={`label-${entry.dayKey}`}
                x={column * index + column / 2}
                y={chartHeight + 12}
                fill={
                  selected === index
                    ? t.accent
                    : entry.dayKey === todayKey
                      ? t.text
                      : t.textSecondary
                }
                fontSize={11}
                textAnchor="middle">
                {DAY_LABELS[index] ?? ''}
              </SvgText>
            );
          })}
          {entries.map((entry, index) => (
            <SvgText
              key={`value-${entry.dayKey}`}
              x={column * index + column / 2}
              y={chartHeight + 28}
              fill={t.textSecondary}
              fontSize={10}
              textAnchor="middle">
              {focusOf(entry) > 0 ? formatDuration(focusOf(entry)) : '—'}
            </SvgText>
          ))}
        </Svg>
        <View className="absolute left-0 right-0 flex-row" style={{ height: chartHeight }}>
          {entries.map((entry, index) => (
            <Pressable
              key={`hit-${entry.dayKey}`}
              accessibilityRole="button"
              accessibilityLabel={`${DAY_LABELS[index] ?? ''} ${formatDuration(focusOf(entry))}`}
              accessibilityState={{ selected: selected === index }}
              onPress={() => onSelect(index)}
              className="flex-1"
            />
          ))}
        </View>
      </View>
      <View className="mt-2 flex-row items-center justify-center gap-4">
        <LegendDot color={t.accent} label="Selected" />
        <LegendDot color={t.accentSecondary} label="Peak" />
        <LegendDot color={t.surfaceHighest} label="Rest" />
      </View>
      <View className="mt-2 min-h-6">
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
