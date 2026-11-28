import { View } from 'react-native';

import { useFlow } from '@/store/selectors';
import { useUiStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';

interface ExtensionInfoSheetProps {
  onClose: () => void;
}

const RULES = [
  {
    icon: 'shuffle' as const,
    title: 'Quiet, seamless pacing',
    body: 'Each block picks a hidden extra amount — sometimes none at all. Instead of jumping the clock, time gently paces itself while you focus.',
    accent: 'secondary' as const,
  },
  {
    icon: 'bell-off' as const,
    title: 'One cue at the true end',
    body: 'No alert or buzz at your planned end.',
    accent: 'primary' as const,
  },
  {
    icon: 'shield' as const,
    title: 'Always under your control',
    body: 'Firm cap per level. Pause, finish, or switch off any time.',
    accent: 'primary' as const,
  },
  {
    icon: 'activity' as const,
    title: 'Adapts & guards against burnout',
    body: 'Learns from your ratings and watches for heavy stretches without breaks, easing off automatically when you need a lighter finish.',
    accent: 'primary' as const,
  },
];

export function ExtensionInfoSheet({ onClose }: ExtensionInfoSheetProps) {
  const { t } = useTheme();
  const flow = useFlow();

  const openSettings = () => {
    onClose();
    if (flow.kind === 'idle') useUiStore.getState().setTab('settings');
  };

  return (
    <View className="gap-4 pb-2">
      <View
        className="gap-0 rounded-3xl border"
        style={{ backgroundColor: t.surfaceLow, borderColor: t.outlineVariant }}>
        {RULES.map((rule, index) => (
          <View
            key={rule.title}
            className="flex-row items-start gap-3 p-4"
            style={
              index < RULES.length - 1
                ? { borderBottomWidth: 1, borderBottomColor: t.outlineVariant, opacity: 1 }
                : undefined
            }>
            <Icon
              name={rule.icon}
              size={18}
              color={rule.accent === 'secondary' ? t.accentSecondary : t.accent}
            />
            <View className="flex-1 gap-1">
              <Text variant="heading">{rule.title}</Text>
              <Text variant="meta" color={t.textSecondary}>
                {rule.body}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <Button label="Open settings" onPress={openSettings} />
      <Button label="Got it" variant="text" style={{ height: 44 }} onPress={onClose} />
    </View>
  );
}
