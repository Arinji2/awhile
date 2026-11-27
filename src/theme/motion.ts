import { Easing } from 'react-native-reanimated';

export const DUR = { instant: 90, fast: 150, base: 200, slow: 320 } as const;

export const SPRING_PRESS = { damping: 18, stiffness: 320, mass: 0.6 } as const;
export const SPRING_SHEET = { damping: 26, stiffness: 300, mass: 0.8 } as const;
export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
