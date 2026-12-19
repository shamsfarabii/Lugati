import type { HomeSummary, Vocabulary } from '@/features/vocabulary/types';

import { RECENTLY_ADDED_LIMIT } from '@/components/home/homeLayout';

const LOADING_VALUE = '—';
const LOADING_DESCRIPTION = 'Loading your progress…';

export type HomeStat = {
  label: string;
  value: string;
};

export type HomeReviewCard = {
  description: string;
  isDisabled: boolean;
};

export type HomeView = {
  totalWordsText: string;
  collectedLabel: string;
  vocabularyAccessibilityLabel: string;
  stats: HomeStat[];
  review: HomeReviewCard;
  quizDescription: string;
  recentItems: Vocabulary[];
};

export function buildHomeView(summary: HomeSummary, isLoading: boolean): HomeView {
  const { counts } = summary.review;
  const dueCount = counts.new + counts.learning + counts.review;
  const reviewDescription =
    dueCount > 0
      ? `${dueCount} ${dueCount === 1 ? 'card' : 'cards'} to study today`
      : summary.totalWords > 0
        ? 'All done for today'
        : 'Add words to start reviewing';

  const quizDescription =
    summary.practice.accuracyPercent === null
      ? `Practice your ${summary.totalWords} ${summary.totalWords === 1 ? 'word' : 'words'}`
      : `${summary.practice.answeredCount} answered · ${summary.practice.accuracyPercent}% accuracy`;

  return {
    totalWordsText: isLoading ? LOADING_VALUE : String(summary.totalWords),
    collectedLabel: `${summary.totalWords === 1 ? 'word' : 'words'} collected`,
    vocabularyAccessibilityLabel: `Vocabulary, ${summary.totalWords} words collected`,
    stats: [
      {
        label: 'Answered',
        value: isLoading ? LOADING_VALUE : String(summary.practice.answeredCount),
      },
      {
        label: 'Accuracy',
        value:
          isLoading || summary.practice.accuracyPercent === null
            ? LOADING_VALUE
            : `${summary.practice.accuracyPercent}%`,
      },
      {
        label: 'Quiz ready',
        value: isLoading ? LOADING_VALUE : String(summary.review.quizEligibleCount),
      },
    ],
    review: {
      description: isLoading ? LOADING_DESCRIPTION : reviewDescription,
      isDisabled: isLoading || summary.totalWords === 0,
    },
    quizDescription: isLoading ? LOADING_DESCRIPTION : quizDescription,
    recentItems: summary.recentlyAdded.slice(0, RECENTLY_ADDED_LIMIT),
  };
}
