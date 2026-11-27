import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';

import { useTheme } from '@/theme/ThemeProvider';

type FeatherName = ComponentProps<typeof Feather>['name'];

interface IconProps {
  name: FeatherName;
  size?: number;
  color?: string;
  label?: string;
}

export function Icon({ name, size = 20, color, label }: IconProps) {
  const { t } = useTheme();
  return (
    <Feather
      name={name}
      size={size}
      color={color ?? t.text}
      accessible={Boolean(label)}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no'}
    />
  );
}
