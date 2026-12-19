import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { type ThemeColors, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS, SPACING } from '@/constants/theme';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { hasHarakah } from '@/utils/harakah';

type HarakahToggleProps = {
  /** All original Arabic texts it controls. Nothing is rendered when none has harakah to show. */
  texts: string[];
  isShown: boolean;
  onChange: (isShown: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

export function HarakahToggle({ texts, isShown, onChange, style }: HarakahToggleProps) {
  const styles = useThemedStyles(createStyles);

  if (!texts.some(hasHarakah)) {
    return null;
  }

  return (
    <Pressable
      onPress={() => onChange(!isShown)}
      accessibilityRole="switch"
      accessibilityLabel="Show harakah"
      accessibilityState={{ checked: isShown }}
      hitSlop={10}
      style={({ pressed }) => [
        styles.toggle,
        isShown && styles.toggleActive,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.label, isShown && styles.labelActive]} maxFontSizeMultiplier={1.4}>
        Harakah
      </Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    toggle: {
      paddingHorizontal: SPACING.sm + 2,
      paddingVertical: SPACING.xs,
      borderRadius: BORDER_RADIUS.round,
      borderWidth: 1,
      borderColor: colors.addButtonBorder,
      backgroundColor: colors.surfaceAddButton,
    },
    toggleActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    pressed: {
      opacity: 0.7,
    },
    label: {
      fontSize: FONT_SIZES.xs,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.primary,
    },
    labelActive: {
      color: colors.textOnPrimary,
    },
  });
}
