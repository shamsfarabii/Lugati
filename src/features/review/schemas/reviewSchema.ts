import { z } from 'zod';

import { REVIEW_RATINGS } from '@/features/review/constants';

export const reviewAnswerSchema = z.object({
  vocabularyId: z.string().min(1),
  rating: z.enum(REVIEW_RATINGS),
});

export type ReviewAnswer = z.infer<typeof reviewAnswerSchema>;
