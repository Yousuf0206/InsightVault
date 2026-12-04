// Round icon-only button (close, back). Always has a spoken label.
import { StyleSheet } from 'react-native';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { MIN_TOUCH_TARGET, useTheme } from './theme';

export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const { colors, scheme } = useTheme();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      haptic="tap"
      hitSlop={6}
      style={[
        styles.base,
        { backgroundColor: colors.surface },
        scheme === 'dark'
          ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline }
          : { boxShadow: colors.shadow },
      ]}
    >
      <Icon name={icon} size={22} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    width: MIN_TOUCH_TARGET - 4,
    height: MIN_TOUCH_TARGET - 4,
    borderRadius: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
