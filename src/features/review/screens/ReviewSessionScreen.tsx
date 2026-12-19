import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { HarakahToggle } from '@/components/ui/HarakahToggle';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ScreenScaffold } from '@/components/ui/ScreenScaffold';
import { type ThemeColors, BORDER_RADIUS, FONT_SIZES, FONT_WEIGHTS, ICON_SIZES, SIZES, SPACING } from '@/constants/theme';
import { useThemedStyles } from '@/theme/useThemedStyles';
import { useTheme } from '@/theme/useTheme';
import { MAX_VOCABULARY_EXAMPLES } from '@/features/vocabulary/constants';
import type { VocabularyExample } from '@/features/vocabulary/types';
import { RatingButton } from '@/features/review/components/RatingButton';
import { REVIEW_RATINGS } from '@/features/review/constants';
import { toReviewErrorMessage } from '@/features/review/services/reviewErrors';
import { getReviewQueue, submitReviewAnswer } from '@/features/review/services/reviewService';
import type { ReviewCard, ReviewQueue, ReviewRating } from '@/features/review/types';
import { createShadow } from '@/helpers/styleHelpers';
import { appAlert } from '@/utils/appAlert';
import { formatArabic } from '@/utils/harakah';
import { commonStyles } from '@/styles/commonStyles';

type SessionTally = {
  remembered: number;
  forgotten: number;
};

const CONTENT_MAX_WIDTH = 640;
const COMPACT_MAX_WIDTH = 360;
const MAX_FONT_SCALE = 1.4;

function displayPromptText(card: ReviewCard, showHarakah: boolean): string {
  const { vocabulary, reviewDirection } = card;
  if (reviewDirection === 'arabic_to_meaning') {
    return formatArabic(vocabulary.arabicWord.trim(), showHarakah) || '—';
  }

  return vocabulary.meaning.trim() || '—';
}

function displayAnswerText(card: ReviewCard, showHarakah: boolean): string {
  const { vocabulary, reviewDirection } = card;
  if (reviewDirection === 'arabic_to_meaning') {
    return vocabulary.meaning.trim() || '—';
  }

  return formatArabic(vocabulary.arabicWord.trim(), showHarakah) || '—';
}

export function ReviewSessionScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [queue, setQueue] = useState<ReviewQueue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Both hold a card key, so every new card starts hidden and without harakah.
  const [revealedCardKey, setRevealedCardKey] = useState<string | null>(null);
  const [harakahCardKey, setHarakahCardKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [tally, setTally] = useState<SessionTally>({ remembered: 0, forgotten: 0 });
  // Set at once, unlike state, so a fast double tap cannot answer a card twice.
  const isSubmittingRef = useRef(false);

  const { width } = useWindowDimensions();
  const isCompact = width < COMPACT_MAX_WIDTH;

  const loadQueue = useCallback(async () => {
    setLoadError(null);

    try {
      setQueue(await getReviewQueue());
    } catch (error: unknown) {
      setLoadError(toReviewErrorMessage(error, 'Could not load your review.'));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadQueue();
    }, [loadQueue]),
  );

  const currentCard = queue?.card ?? null;
  const isRevealed = currentCard !== null && revealedCardKey === currentCard.key;
  const answered = tally.remembered + tally.forgotten;

  const handleReveal = () => {
    if (currentCard) {
      setRevealedCardKey(currentCard.key);
    }
  };

  const handleRating = async (rating: ReviewRating) => {
    if (!currentCard || !isRevealed || isSubmittingRef.current) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await submitReviewAnswer({ vocabularyId: currentCard.vocabularyId, rating });

      const outcome = rating === 'again' ? 'forgotten' : 'remembered';
      setTally((prev) => ({ ...prev, [outcome]: prev[outcome] + 1 }));
      await loadQueue();
    } catch (error: unknown) {
      setSubmitError(toReviewErrorMessage(error, 'Could not save your answer.'));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const confirmExit = () => {
    appAlert(
      'Leave this review?',
      'Your progress is saved. You can continue any time.',
      [
        { text: 'Stay', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => router.back() },
      ],
    );
  };

  const renderShell = (children: ReactNode, onBack: () => void = () => router.back()) => (
    <ScreenScaffold scroll={false} contentContainerStyle={styles.scaffold}>
      <View style={[commonStyles.grow, styles.container]}>
        <ScreenHeader title="Daily Review" onBack={onBack} />
        {children}
      </View>
    </ScreenScaffold>
  );

  if (loadError) {
    return renderShell(
      <StateView
        icon="warning"
        iconColor={colors.danger}
        iconBackground={colors.surfaceDanger}
        title="Could not open review"
        body={loadError}
      >
        <PrimaryButton label="Try again" onPress={() => void loadQueue()} />
      </StateView>,
    );
  }

  if (!queue) {
    return renderShell(
      <View style={[commonStyles.grow, commonStyles.centered]}>
        <ActivityIndicator color={colors.primary} />
      </View>,
    );
  }

  if (!currentCard) {
    const rememberedPercent = answered > 0 ? Math.round((tally.remembered / answered) * 100) : null;

    return renderShell(
      <StateView
        icon="checkmarkCircle"
        title="All done for today"
        body="Nice work! Each word will come back when it is due. Reviewed words can now appear in quizzes."
      >
        {answered > 0 ? (
          <View style={[commonStyles.row, styles.summary]}>
            <SummaryStat label="Answers" value={String(answered)} />
            <SummaryStat label="Remembered" value={String(tally.remembered)} tone="success" />
            <SummaryStat label="Again" value={String(tally.forgotten)} tone="danger" />
          </View>
        ) : null}

        {rememberedPercent !== null ? (
          <Text style={styles.summaryCaption} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            You remembered {rememberedPercent}% of the cards you answered this session.
          </Text>
        ) : null}

        <View style={styles.stateActions}>
          <PrimaryButton
            label="Attempt Quiz"
            onPress={() => router.replace('/quiz')}
            trailing={
              <AppIcon
                name="arrowRight"
                size={ICON_SIZES.md}
                color={colors.textOnPrimary}
                weight="bold"
              />
            }
          />
          <PrimaryButton
            label="Back to Home"
            variant="secondary"
            onPress={() => router.replace('/')}
          />
        </View>
      </StateView>,
      () => router.replace('/'),
    );
  }

  const { counts } = queue;
  const remaining = counts.new + counts.learning + counts.review;
  const progressPercent = (answered / (answered + remaining)) * 100;

  const isArabicPrompt = currentCard.reviewDirection === 'arabic_to_meaning';
  const isHarakahShown = harakahCardKey === currentCard.key;
  const promptText = displayPromptText(currentCard, isHarakahShown);
  const answerText = displayAnswerText(currentCard, isHarakahShown);
  const examples = currentCard.vocabulary.examples.slice(0, MAX_VOCABULARY_EXAMPLES);
  // One toggle covers all Arabic on the card, counting only what is already visible.
  const visibleArabicTexts = [
    ...(isArabicPrompt || isRevealed ? [currentCard.vocabulary.arabicWord] : []),
    ...(isRevealed ? examples.map((example) => example.sentence) : []),
  ];
  const hasDescription = Boolean(currentCard.vocabulary.description?.trim());
  const hasImage = Boolean(currentCard.vocabulary.imageUri?.trim());
  const hasDetails = hasImage || examples.length > 0 || hasDescription;
  const promptHint = isArabicPrompt
    ? 'What does this word mean?'
    : 'How do you say this in Arabic?';

  return renderShell(
    <>
      <View style={styles.progressBlock}>
        <View style={[commonStyles.row, commonStyles.spaceBetween, commonStyles.alignCenter]}>
          <Text style={styles.progressLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {remaining} {remaining === 1 ? 'card' : 'cards'} left
          </Text>
          <View style={[commonStyles.row, styles.counts]}>
            <CountPill label="New" value={counts.new} />
            <CountPill label="Learning" value={counts.learning} />
            <CountPill label="Review" value={counts.review} />
          </View>
        </View>
        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityLabel={`${remaining} cards left`}
          accessibilityValue={{ min: 0, max: answered + remaining, now: answered }}
        >
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>

      <ScrollView
        key={currentCard.key}
        style={commonStyles.grow}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* The toggle sits beside the card, not inside it, so screen readers can reach it. */}
        <View>
          <Pressable
            onPress={handleReveal}
            disabled={isRevealed}
            accessibilityRole="button"
            accessibilityLabel={
              isRevealed
                ? `${promptText}. Answer: ${answerText}`
                : `${promptText}. Tap to reveal the answer`
            }
            style={({ pressed }) => [
              styles.flashcard,
              isCompact && styles.flashcardCompact,
              pressed && !isRevealed && styles.flashcardPressed,
            ]}
          >
            <View style={[commonStyles.row, commonStyles.alignCenter, styles.directionChip]}>
              <Text style={styles.directionChipText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {isArabicPrompt ? 'Arabic → Meaning' : 'Meaning → Arabic'}
              </Text>
            </View>

            <Text style={styles.promptHint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {promptHint}
            </Text>

            <Text
              style={[
                isArabicPrompt ? styles.promptArabic : styles.promptMeaning,
                isCompact && (isArabicPrompt ? styles.promptArabicCompact : styles.promptMeaningCompact),
              ]}
              maxFontSizeMultiplier={1.3}
            >
              {promptText}
            </Text>

            {!isRevealed ? (
              <View style={[commonStyles.row, commonStyles.centered, styles.revealPlaceholder]}>
                <AppIcon name="eye" size={ICON_SIZES.md} color={colors.primary} />
                <Text style={styles.revealHint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  Tap to reveal the answer
                </Text>
              </View>
            ) : (
              <View style={styles.answerBlock}>
                <Text style={styles.answerLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  Answer
                </Text>
                <Text
                  style={[
                    isArabicPrompt ? styles.answerMeaning : styles.answerArabic,
                    isCompact && styles.answerCompact,
                  ]}
                  maxFontSizeMultiplier={1.3}
                >
                  {answerText}
                </Text>
              </View>
            )}
          </Pressable>

          <HarakahToggle
            texts={visibleArabicTexts}
            isShown={isHarakahShown}
            onChange={(isShown) => setHarakahCardKey(isShown ? currentCard.key : null)}
            style={styles.harakahToggle}
          />
        </View>

        {isRevealed && hasDetails ? (
          <View style={styles.details}>
            {hasImage ? (
              <View style={styles.imageCard}>
                <Image
                  source={{ uri: currentCard.vocabulary.imageUri }}
                  style={styles.image}
                  contentFit="cover"
                  accessibilityLabel="Vocabulary image"
                />
              </View>
            ) : null}

            {examples.length > 0 ? (
              <DetailSection title="Examples">
                {examples.map((example, index) => (
                  <ExampleItem
                    key={`${index}-${example.sentence}`}
                    example={example}
                    isHarakahShown={isHarakahShown}
                    isLast={index === examples.length - 1}
                  />
                ))}
              </DetailSection>
            ) : null}

            {hasDescription ? (
              <DetailSection title="Notes">
                <Text style={styles.notesText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {currentCard.vocabulary.description}
                </Text>
              </DetailSection>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Actions */}
      <View style={styles.footer}>
        {submitError ? (
          <View style={[commonStyles.row, commonStyles.alignCenter, styles.footerError]}>
            <AppIcon name="warning" size={ICON_SIZES.sm} color={colors.danger} />
            <Text style={styles.footerErrorText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {submitError}
            </Text>
          </View>
        ) : null}

        {!isRevealed ? (
          <PrimaryButton
            label="Show Answer"
            onPress={handleReveal}
            leading={<AppIcon name="eye" size={ICON_SIZES.md} color={colors.textOnPrimary} />}
          />
        ) : (
          <>
            <Text style={styles.footerPrompt} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              How well did you remember it?
            </Text>
            <View style={[commonStyles.row, styles.ratingRow]}>
              {REVIEW_RATINGS.map((rating) => (
                <RatingButton
                  key={rating}
                  rating={rating}
                  interval={currentCard.nextIntervals[rating]}
                  disabled={isSubmitting}
                  onPress={() => void handleRating(rating)}
                />
              ))}
            </View>
          </>
        )}
      </View>
    </>,
    confirmExit,
  );
}

type Tone = 'success' | 'danger';

function CountPill({ label, value }: { label: string; value: number }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.countPill} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.countPillText} maxFontSizeMultiplier={1.2}>
        {label} {value}
      </Text>
    </View>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: string; tone?: Tone }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.summaryStat}>
      <Text
        style={[
          styles.summaryValue,
          tone === 'success' && styles.summaryValueSuccess,
          tone === 'danger' && styles.summaryValueDanger,
        ]}
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
      >
        {value}
      </Text>
      <Text
        style={styles.summaryLabel}
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </View>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title}
      </Text>
      <View style={styles.detailCard}>{children}</View>
    </View>
  );
}

type ExampleItemProps = {
  example: VocabularyExample;
  isHarakahShown: boolean;
  isLast: boolean;
};

function ExampleItem({ example, isHarakahShown, isLast }: ExampleItemProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.exampleRow, !isLast && styles.exampleRowBorder]}>
      <Text style={styles.exampleSentence} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {formatArabic(example.sentence, isHarakahShown)}
      </Text>
      {example.meaning?.trim() ? (
        <Text style={styles.exampleMeaning} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {example.meaning}
        </Text>
      ) : null}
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
    <ScrollView
      style={commonStyles.grow}
      contentContainerStyle={[commonStyles.centered, styles.state]}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          commonStyles.centered,
          styles.stateIcon,
          { backgroundColor: resolvedIconBackground },
        ]}
      >
        <AppIcon name={icon} size={36} color={resolvedIconColor} />
      </View>
      <Text style={styles.stateTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title}
      </Text>
      <Text style={styles.stateBody} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {body}
      </Text>
      {children}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  const cardShadow = createShadow(3, colors.shadow, 0.08, 14, { width: 0, height: 6 });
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
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.lg,
    },

    // Progress
    progressBlock: {
      marginTop: -SPACING.xs,
      marginBottom: SPACING.md,
    },
    progressLabel: {
      fontSize: FONT_SIZES.md,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.text,
    },
    counts: {
      flexShrink: 1,
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: SPACING.xs + 2,
    },
    countPill: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: 3,
      borderRadius: BORDER_RADIUS.round,
      backgroundColor: colors.surfaceMuted,
    },
    countPillText: {
      fontSize: FONT_SIZES.xs,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.primary,
    },
    progressTrack: {
      height: SIZES.quizTimerTrackHeight + 2,
      marginTop: SPACING.sm + 2,
      borderRadius: BORDER_RADIUS.round,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: BORDER_RADIUS.round,
      backgroundColor: colors.primary,
    },

    // Flashcard
    flashcard: {
      minHeight: 280,
      paddingHorizontal: SPACING.xl,
      paddingVertical: SPACING.xl,
      borderRadius: BORDER_RADIUS.hero,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      ...cardShadow,
    },
    flashcardCompact: {
      minHeight: 240,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.lg,
    },
    flashcardPressed: {
      backgroundColor: colors.surfacePressed,
      transform: [{ scale: 0.995 }],
    },
    directionChip: {
      position: 'absolute',
      top: SPACING.md,
      left: SPACING.md,
      paddingHorizontal: SPACING.sm + 2,
      paddingVertical: SPACING.xs,
      borderRadius: BORDER_RADIUS.round,
      backgroundColor: colors.surfaceMuted,
    },
    directionChipText: {
      fontSize: FONT_SIZES.xs,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.primary,
    },
    harakahToggle: {
      position: 'absolute',
      top: SPACING.md,
      right: SPACING.md,
    },
    promptHint: {
      marginTop: SPACING.xl,
      marginBottom: SPACING.md,
      fontSize: FONT_SIZES.md,
      color: colors.textMuted,
      textAlign: 'center',
    },
    promptArabic: {
      fontSize: 44,
      lineHeight: 72,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.arabicWord,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    promptArabicCompact: {
      fontSize: 36,
      lineHeight: 60,
    },
    promptMeaning: {
      fontSize: FONT_SIZES.hero + 4,
      lineHeight: 40,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.textDark,
      textAlign: 'center',
    },
    promptMeaningCompact: {
      fontSize: FONT_SIZES.display,
      lineHeight: 32,
    },
    revealPlaceholder: {
      alignSelf: 'stretch',
      marginTop: SPACING.xl,
      paddingVertical: SPACING.md,
      paddingHorizontal: SPACING.md,
      gap: SPACING.sm,
      borderRadius: BORDER_RADIUS.lg,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.addButtonBorder,
      backgroundColor: colors.surfaceAddButton,
    },
    revealHint: {
      flexShrink: 1,
      fontSize: FONT_SIZES.md,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.primary,
    },
    answerBlock: {
      alignSelf: 'stretch',
      alignItems: 'center',
      marginTop: SPACING.xl,
      paddingVertical: SPACING.md,
      paddingHorizontal: SPACING.md,
      borderRadius: BORDER_RADIUS.lg,
      backgroundColor: colors.surfaceMuted,
    },
    answerLabel: {
      fontSize: FONT_SIZES.xs,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.textMuted,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      marginBottom: SPACING.xs,
    },
    answerMeaning: {
      fontSize: FONT_SIZES.display,
      lineHeight: 32,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.primary,
      textAlign: 'center',
    },
    answerArabic: {
      fontSize: FONT_SIZES.stat - 6,
      lineHeight: 56,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.primary,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    answerCompact: {
      fontSize: FONT_SIZES.xxxl + 2,
      lineHeight: 40,
    },

    details: {
      marginTop: SPACING.lg,
      gap: SPACING.lg,
    },
    imageCard: {
      borderRadius: BORDER_RADIUS.card,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    image: {
      width: '100%',
      aspectRatio: 16 / 9,
    },
    detailSection: {
      gap: SPACING.sm,
    },
    detailTitle: {
      fontSize: FONT_SIZES.sm,
      fontWeight: FONT_WEIGHTS.bold,
      color: colors.textMuted,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      paddingHorizontal: SPACING.xs,
    },
    detailCard: {
      padding: SPACING.md,
      borderRadius: BORDER_RADIUS.card,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    exampleRow: {
      paddingVertical: SPACING.sm,
    },
    exampleRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderLight,
    },
    exampleSentence: {
      fontSize: FONT_SIZES.xxl + 1,
      lineHeight: 30,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.arabicWord,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    exampleMeaning: {
      marginTop: SPACING.xs,
      fontSize: FONT_SIZES.md,
      lineHeight: 20,
      color: colors.textMuted,
    },
    notesText: {
      fontSize: FONT_SIZES.md,
      lineHeight: 22,
      color: colors.text,
    },

    // Footer
    footer: {
      paddingTop: SPACING.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
    },
    footerPrompt: {
      marginBottom: SPACING.sm + 2,
      fontSize: FONT_SIZES.sm,
      fontWeight: FONT_WEIGHTS.semibold,
      color: colors.textMuted,
      textAlign: 'center',
    },
    footerError: {
      gap: SPACING.xs + 2,
      marginBottom: SPACING.sm + 2,
    },
    footerErrorText: {
      flexShrink: 1,
      fontSize: FONT_SIZES.sm,
      color: colors.danger,
    },
    ratingRow: {
      gap: SPACING.sm,
    },

    state: {
      flexGrow: 1,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xl,
    },
    stateIcon: {
      width: 76,
      height: 76,
      borderRadius: BORDER_RADIUS.round,
      marginBottom: SPACING.lg,
    },
    stateTitle: {
      fontSize: FONT_SIZES.hero - 4,
      fontWeight: FONT_WEIGHTS.extraBold,
      color: colors.textDark,
      textAlign: 'center',
      marginBottom: SPACING.xs + 2,
    },
    stateBody: {
      fontSize: FONT_SIZES.md,
      lineHeight: 21,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 340,
      marginBottom: SPACING.lg,
    },
    stateActions: {
      alignSelf: 'stretch',
      gap: SPACING.sm + 2,
      marginTop: SPACING.sm,
    },
    summary: {
      alignSelf: 'stretch',
      paddingVertical: SPACING.md,
      borderRadius: BORDER_RADIUS.card,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    summaryStat: {
      flex: 1,
      minWidth: 0,
      alignItems: 'center',
      paddingHorizontal: SPACING.xs,
    },
    summaryValue: {
      fontSize: FONT_SIZES.hero,
      fontWeight: FONT_WEIGHTS.extraBold,
      color: colors.textDark,
    },
    summaryValueSuccess: {
      color: colors.primary,
    },
    summaryValueDanger: {
      color: colors.danger,
    },
    summaryLabel: {
      marginTop: 2,
      fontSize: FONT_SIZES.xs,
      color: colors.textMuted,
    },
    summaryCaption: {
      marginTop: SPACING.sm + 2,
      fontSize: FONT_SIZES.sm,
      color: colors.textMuted,
      textAlign: 'center',
    },
  });
}
