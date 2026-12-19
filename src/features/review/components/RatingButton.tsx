import { Pressable, StyleSheet, Text } from 'react-native';

import { type ThemeColors, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS, SIZES, SPACING } from '@/constants/theme';
import { REVIEW_RATING_LABELS } from '@/features/review/constants';
import type { ReviewRating } from '@/features/review/types';
import { commonStyles } from '@/styles/commonStyles';
import { useThemedStyles } from '@/theme/useThemedStyles';

const MAX_FONT_SCALE = 1.2;

type RatingButtonProps = {
  rating: ReviewRating;
  /** When the card comes back if this rating is chosen, such as "10m" or "4d". */
  interval: string;
  disabled: boolean;
  onPress: () => void;
};

export function RatingButton({ rating, interval, disabled, onPress }: RatingButtonProps) {
  const styles = useThemedStyles(createStyles);
  const label = REVIEW_RATING_LABELS[rating];

  const textStyle = [
    rating === 'again' && styles.textAgain,
    rating === 'good' && styles.textGood,
  ];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}, next review in ${interval}`}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        commonStyles.centered,
        styles.button,
        rating === 'again' && styles.buttonAgain,
        rating === 'good' && styles.buttonGood,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text
        style={[styles.interval, textStyle]}
        numberOfLines={1}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {interval}
      </Text>
      <Text
        style={[styles.label, textStyle]}
        numberOfLines={1}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    button: {
      flex: 1,
      minHeight: SIZES.addButtonHeight,
      paddingHorizontal: SPACING.xs,
      borderRadius: BORDER_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    buttonAgain: {
      borderColor: colors.borderDanger,
      backgroundColor: colors.surfaceDanger,
    },
    buttonGood: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    disabled: {
      opacity: 0.5,
    },
    pressed: {
      opacity: 0.85,
      transform: [{ scale: 0.98 }],
    },
    interval: {
      fontSize: FONT_SIZES.xs,
      fontWeight: FONT_WEIGHTS.medium,
      color: colors.primary,
    },
    label: {
      marginTop: 2,
      fontSize: FONT_SIZES.lg,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.primary,
    },
    textAgain: {
      color: colors.danger,
    },
    textGood: {
      color: colors.textOnPrimary,
    },
  });
}
