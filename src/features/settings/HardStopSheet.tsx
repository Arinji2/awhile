import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { formatClockTime } from '@/core/time';
import type { HardStop } from '@/core/types';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { PressableScale } from '@/ui/PressableScale';
import { Sheet } from '@/ui/Sheet';
import { Stepper } from '@/ui/Stepper';
import { Text } from '@/ui/Text';

const OPTIONS: readonly { value: HardStop['mode']; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'noExtend', label: 'Never extend past planned time' },
  { value: 'time', label: 'Stop at a set time' },
];

interface HardStopSheetProps {
  visible: boolean;
  hardStop: HardStop;
  onClose: () => void;
  onApply: (hardStop: HardStop) => void;
}

export function HardStopSheet({ visible, hardStop, onClose, onApply }: HardStopSheetProps) {
  const { t } = useTheme();
  const [mode, setMode] = useState<HardStop['mode']>(hardStop.mode);
  const [hours, setHours] = useState(18);
  const [minutes, setMinutes] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    const frame = requestAnimationFrame(() => {
      setMode(hardStop.mode);
      const value = hardStop.mode === 'time' ? hardStop.minutesOfDay : 18 * 60;
      setHours(Math.floor(value / 60));
      setMinutes(Math.min(55, Math.round((value % 60) / 5) * 5));
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, hardStop]);

  const apply = () => {
    const next: HardStop =
      mode === 'time'
        ? { mode: 'time', minutesOfDay: Math.min(1439, hours * 60 + (minutes % 60)) }
        : { mode };
    onClose();
    onApply(next);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Hard stop">
      <View className="gap-4 pb-2">
        {OPTIONS.map((option) => {
          const selected = mode === option.value;
          return (
            <PressableScale
              key={option.value}
              haptic
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => setMode(option.value)}
              style={{
                backgroundColor: selected ? t.accentSoft : t.surfaceSubtle,
                borderColor: selected ? t.accent : t.border,
              }}
              className="min-h-14 flex-row items-center gap-3 rounded-2xl border px-4">
              <View className="flex-1">
                <Text variant="label">{option.label}</Text>
              </View>
              {selected ? <Icon name="check" size={18} color={t.accent} /> : null}
            </PressableScale>
          );
        })}

        {mode === 'time' ? (
          <View className="gap-4 rounded-2xl p-4" style={{ backgroundColor: t.surfaceSubtle }}>
            <Text variant="heading" numeric color={t.accent}>
              {formatClockTime(Math.min(1439, hours * 60 + (minutes % 60)))}
            </Text>
            <Stepper
              value={hours}
              onChange={setHours}
              min={0}
              max={23}
              formatValue={(value) => `${value} h`}
              decreaseLabel="Decrease hour"
              increaseLabel="Increase hour"
            />
            <Stepper
              value={minutes % 60}
              onChange={(value) => setMinutes(value)}
              min={0}
              max={55}
              step={5}
              formatValue={(value) => `${String(value).padStart(2, '0')} min`}
              decreaseLabel="Decrease minutes"
              increaseLabel="Increase minutes"
            />
          </View>
        ) : null}

        <Button label="Apply" onPress={apply} />
      </View>
    </Sheet>
  );
}
