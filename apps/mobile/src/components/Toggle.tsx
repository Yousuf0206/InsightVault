// Switch in the brand color (the platform default is teal on Android, green on iOS).
import { Switch, type SwitchProps } from 'react-native';

import { haptics } from './haptics';
import { useTheme } from './theme';

export function Toggle({ onValueChange, ...rest }: SwitchProps) {
  const { colors } = useTheme();
  return (
    <Switch
      trackColor={{ false: colors.border, true: colors.primary }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={colors.border}
      onValueChange={(v) => {
        haptics.select();
        onValueChange?.(v);
      }}
      {...rest}
    />
  );
}
