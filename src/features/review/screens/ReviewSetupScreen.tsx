import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ScreenScaffold } from '@/components/ui/ScreenScaffold';
import { BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS, ICON_SIZES, SIZES, SPACING, type ThemeColors } from '@/constants/theme';
import { ANKI_CONFIG, ESTIMATED_SECONDS_PER_CARD } from '@/features/review/constants';
import { toReviewErrorMessage } from '@/features/review/services/reviewErrors';
import { getReviewOverview } from '@/features/review/services/reviewService';
import type { ReviewOverview } from '@/features/review/types';
import { createShadow } from '@/helpers/styleHelpers';
import { commonStyles } from '@/styles/commonStyles';
import { useTheme } from '@/theme/useTheme';
import { useThemedStyles } from '@/theme/useThemedStyles';

const CONTENT_MAX_WIDTH = 640;
const MAX_FONT_SCALE = 1.4;

const HOW_IT_WORKS: { icon: AppIconName; title: string; body: string }[] = [
  {
    icon: 'book',
    title: 'See the word',
    body: 'Cards show either the Arabic word or its meaning first.',
  },
  {
    icon: 'eye',
    title: 'Recall, then reveal',
    body: 'Think of the answer, then tap the card to check yourself.',
  },
  {
    icon: 'checkmarkCircle',
    title: 'Rate yourself',
    body: 'Choose Again, Hard, Good or Easy. Each button shows when the word will come back.',
  },
  {
    icon: 'calendar',
    title: 'Come back when words are due',
    body: `Words you know well return less often. You get up to ${ANKI_CONFIG.newCardsPerDay} new words a day.`,
  },
];

function formatEstimate(cardCount: number) {
  const minutes = Math.max(1, Math.round((cardCount * ESTIMATED_SECONDS_PER_CARD) / 60));
  return `~ ${minutes} min`;
}

function formatNextReview(days: number | null): string {
  if (days === null) {
    return '';
  }

  return days === 1 ? ' Your next cards are ready tomorrow.' : ` Your next cards are ready in ${days} days.`;
}

export function ReviewSetupScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [overview, setOverview] = useState<ReviewOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoadError(null);

    try {
      setOverview(await getReviewOverview());
    } catch (error: unknown) {
      setLoadError(toReviewErrorMessage(error, 'Could not load your review.'));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOverview();
    }, [loadOverview]),
  );

  const renderBody = () => {
    if (loadError) {
      return (
        <StateView
          icon="warning"
          iconColor={colors.danger}
          iconBackground={colors.surfaceDanger}
          title="Could not open review"
          body={loadError}
        >
          <PrimaryButton
            label="Try again"
            variant="secondary"
            onPress={() => void loadOverview()}
            style={styles.stateButton}
          />
        </StateView>
      );
    }

    if (!overview) {
      return (
        <View style={[commonStyles.grow, commonStyles.centered]}>
          <ActivityIndicator color={colors.primary} />
        </View>
      );
    }

    if (overview.totalVocabulary === 0) {
      return (
        <StateView
          icon="book"
          title="No vocabulary yet"
          body="Add a few words first, then come back to review them before they appear in a quiz."
        >
          <PrimaryButton
            label="Add Vocabulary"
            onPress={() => router.push('/vocabulary/new')}
            style={styles.stateButton}
          />
        </StateView>
      );
    }

    const { counts } = overview;
    const dueCount = counts.new + counts.learning + counts.review;

    if (dueCount === 0) {
      return (
        <StateView
          icon="checkmarkCircle"
          title="All done for today"
          body={`You have no cards left to study.${formatNextReview(overview.daysUntilNextReview)}`}
        >
          <PrimaryButton
            label="Back to Home"
            variant="secondary"
            onPress={() => router.replace('/')}
            style={styles.stateButton}
          />
        </StateView>
      );
    }

    return (
      <>
        <ScrollView
          style={commonStyles.grow}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroCard}>
            <Text style={styles.heroDecoration} maxFontSizeMultiplier={1} aria-hidden>
              مراجعة
            </Text>
            <Text style={styles.heroLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              To study today
            </Text>

            <View style={[commonStyles.row, styles.heroStats]}>
              <HeroStat label="New" value={counts.new} />
              <HeroStat label="Learning" value={counts.learning} hasDivider />
              <HeroStat label="Review" value={counts.review} hasDivider />
            </View>

            <Text style={styles.heroMeta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {formatEstimate(dueCount)} · {overview.quizEligibleCount} of{' '}
              {overview.totalVocabulary} words ready for quiz
            </Text>
          </View>

          {/* How it works */}
          <Text style={styles.sectionTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            How it works
          </Text>
          <View style={styles.stepsCard}>
            {HOW_IT_WORKS.map((step, index) => (
              <View
                key={step.title}
                style={[
                  commonStyles.row,
                  styles.stepRow,
                  index !== HOW_IT_WORKS.length - 1 && styles.stepRowBorder,
                ]}
              >
                <View style={[commonStyles.centered, styles.stepIcon]}>
                  <AppIcon name={step.icon} size={ICON_SIZES.md} color={colors.primary} />
                </View>
                <View style={[commonStyles.grow, styles.stepText]}>
                  <Text style={styles.stepTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {step.title}
                  </Text>
                  <Text style={styles.stepBody} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                    {step.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <PrimaryButton
            label={`Start Review (${dueCount})`}
            onPress={() => router.push('/review/session')}
            trailing={
              <AppIcon
                name="arrowRight"
                size={ICON_SIZES.md}
                color={colors.textOnPrimary}
                weight="bold"
              />
            }
          />
        </View>
      </>
    );
  };

  return (
    <ScreenScaffold scroll={false} contentContainerStyle={styles.scaffold}>
      <View style={[commonStyles.grow, styles.container]}>
        <ScreenHeader title="Daily Review" onBack={() => router.back()} />
        {renderBody()}
      </View>
    </ScreenScaffold>
  );
}

type HeroStatProps = {
  label: string;
  value: number;
  hasDivider?: boolean;
};

function HeroStat({ label, value, hasDivider = false }: HeroStatProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.heroStat, hasDivider && styles.heroStatDivider]}>
      <Text style={styles.heroStatValue} maxFontSizeMultiplier={1.2} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.heroStatLabel} maxFontSizeMultiplier={1.2} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

type StateViewProps = {
  icon: AppIconName;
  iconColor?: string;
  iconBackground?: string;
  title: string;
  body: string;
  children?: ReactNode;
};

function StateView({
  icon,
  iconColor,
  iconBackground,
  title,
  body,
  children,
}: StateViewProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const resolvedIconColor = iconColor ?? colors.primary;
  const resolvedIconBackground = iconBackground ?? colors.surfaceMuted;

  return (
    <View style={[commonStyles.grow, commonStyles.centered, styles.state]}>
      <View
        style={[
          commonStyles.centered,
          styles.stateIcon,
          { backgroundColor: resolvedIconBackground },
        ]}
      >
        <AppIcon name={icon} size={ICON_SIZES.xxl} color={resolvedIconColor} />
      </View>
      <Text style={styles.stateTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title}
      </Text>
      <Text style={styles.stateBody} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {body}
      </Text>
      {children}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const heroShadow = createShadow(6, colors.shadow, 0.2, 16, { width: 0, height: 8 });
  return StyleSheet.create({
    scaffold: {
      paddingBottom: SPACING.md,
    },
    container: {
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    scrollContent: {
      paddingBottom: SPACING.lg,
    },

    // Hero
    heroCard: {
      padding: SPACING.lg,
      borderRadius: BORDER_RADIUS.hero,
      backgroundColor: colors.primaryDark,
      overflow: 'hidden',
      marginBottom: SPACING.lg,
      ...heroShadow,
    },
    heroDecoration: {
      position: 'absolute',
      right: 0,
      top: -SPACING.md,
      fontSize: FONT_SIZES.decoration,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.decorationOverlay,
    },
    heroLabel: {
      fontSize: FONT_SIZES.lg,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.textOnDarkCard,
    },
    heroMeta: {
      marginTop: SPACING.md,
      fontSize: FONT_SIZES.sm,
      color: colors.textOnDarkCardMuted,
    },
    heroStats: {
      marginTop: SPACING.md,
    },
    heroStat: {
      flex: 1,
      minWidth: 0,
    },
    heroStatDivider: {
      paddingLeft: SPACING.md,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: colors.heroDivider,
    },
    heroStatValue: {
      fontSize: FONT_SIZES.stat - 8,
      lineHeight: FONT_SIZES.stat,
      fontWeight: FONT_WEIGHTS.extraBold,
      color: colors.textOnPrimary,
    },
    heroStatLabel: {
      fontSize: FONT_SIZES.sm,
      color: colors.textOnDarkCardMuted,
    },

    sectionTitle: {
      fontSize: FONT_SIZES.xxl,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.text,
      marginBottom: SPACING.sm + SPACING.xs,
    },
    stepsCard: {
      borderRadius: BORDER_RADIUS.card,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      overflow: 'hidden',
    },
    stepRow: {
      padding: SPACING.md,
      gap: SPACING.md - 2,
    },
    stepRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
    },
    stepIcon: {
      width: SIZES.iconButton + 4,
      height: SIZES.iconButton + 4,
      borderRadius: BORDER_RADIUS.sm,
      backgroundColor: colors.surfaceMuted,
    },
    stepText: {
      minWidth: 0,
    },
    stepTitle: {
      fontSize: FONT_SIZES.lg,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.text,
    },
    stepBody: {
      marginTop: 2,
      fontSize: FONT_SIZES.sm,
      lineHeight: 19,
      color: colors.textMuted,
    },

    footer: {
      paddingTop: SPACING.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    state: {
      paddingHorizontal: SPACING.lg,
    },
    stateIcon: {
      width: 64,
      height: 64,
      borderRadius: BORDER_RADIUS.round,
      marginBottom: SPACING.md,
    },
    stateTitle: {
      fontSize: FONT_SIZES.xxxl,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.text,
      marginBottom: SPACING.xs + 2,
      textAlign: 'center',
    },
    stateBody: {
      fontSize: FONT_SIZES.md,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 320,
      marginBottom: SPACING.lg,
    },
    stateButton: {
      alignSelf: 'stretch',
    },
  });
}
