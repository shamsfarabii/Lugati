import {
  countVocabulary,
  deleteAllVocabulary as deleteAllVocabularyRows,
  deleteVocabulary as deleteVocabularyRow,
  deleteVocabularyByIds as deleteVocabularyRowsByIds,
  findRecentVocabulary,
  findVocabularyById,
  insertVocabulary,
  searchVocabulary,
  updateVocabulary,
} from '@/features/vocabulary/repositories/vocabularyRepository';
import type { VocabularyValidatedInput } from '@/features/vocabulary/schemas/vocabularySchema';
import type { HomeSummary, Vocabulary, VocabularyInput } from '@/features/vocabulary/types';
import { getPracticeSummary } from '@/features/quiz/services/quizService';
import { insertInitialReviewState } from '@/features/review/repositories/reviewRepository';
import { getReviewOverview } from '@/features/review/services/reviewService';
import { sortByArabic } from '@/utils/arabicSort';
import { createId } from '@/utils/createId';
import { toIsoNow } from '@/utils/dates';

function toVocabularyInput(values: VocabularyValidatedInput): VocabularyInput {
  return {
    arabicWord: values.arabicWord,
    meaning: values.meaning,
    examples: values.examples,
    description: values.description,
    imageUri: values.imageUri,
  };
}

export async function getHomeSummary(): Promise<HomeSummary> {
  const [totalWords, practice, recentlyAdded, reviewOverview] = await Promise.all([
    countVocabulary(),
    getPracticeSummary(),
    findRecentVocabulary(3),
    getReviewOverview(),
  ]);

  return {
    totalWords,
    recentlyAdded,
    practice,
    review: {
      quizEligibleCount: reviewOverview.quizEligibleCount,
      counts: reviewOverview.counts,
    },
  };
}

export async function listVocabulary(searchQuery: string): Promise<Vocabulary[]> {
  const vocabularies = await searchVocabulary(searchQuery);
  return sortByArabic(vocabularies, (vocabulary) => vocabulary.arabicWord);
}

export async function getVocabulary(id: string): Promise<Vocabulary | null> {
  return findVocabularyById(id);
}

export async function createVocabulary(values: VocabularyValidatedInput): Promise<Vocabulary> {
  const input = toVocabularyInput(values);
  const id = createId();
  const nowIso = toIsoNow();

  const vocabulary = await insertVocabulary(
    id,
    input,
    { createdAt: nowIso, updatedAt: nowIso },
  );

  await insertInitialReviewState(id, nowIso);
  return vocabulary;
}

export async function saveVocabulary(
  id: string,
  values: VocabularyValidatedInput,
): Promise<Vocabulary> {
  const input = toVocabularyInput(values);
  const updatedAt = toIsoNow();
  return updateVocabulary(id, input, updatedAt);
}

export async function removeVocabulary(id: string): Promise<void> {
  await deleteVocabularyRow(id);
}

export async function removeVocabularies(ids: string[]): Promise<number> {
  return deleteVocabularyRowsByIds(ids);
}

export async function removeAllVocabulary(): Promise<number> {
  return deleteAllVocabularyRows();
}
