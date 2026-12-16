/**
 * SM-2-style Spaced Repetition engine inherited from SATDucAn `DAStudy`.
 * Stages 0..12 map to review intervals in days.
 */

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

// Intervals in days for stages 0..12
const STAGE_DAYS = [0, 1, 2, 4, 7, 12, 20, 30, 45, 60, 90, 120, 180];

export interface SpacedState {
  stage: number;
  times: number;
  lapses: number;
  dueAt: Date;
  reviewedAt: Date;
  resolved: boolean;
}

export function applySpacedReview(
  current: { stage: number; times: number; lapses: number },
  grade: ReviewGrade,
  now: Date = new Date(),
): SpacedState {
  let stage = Math.max(0, Math.min(12, current.stage || 0));
  const times = (current.times || 0) + 1;
  let lapses = current.lapses || 0;

  if (grade === 'again') {
    stage = 0;
    lapses += 1;
  } else if (grade === 'hard') {
    stage = Math.max(1, stage);
  } else if (grade === 'good') {
    stage = Math.min(12, stage + 1);
  } else if (grade === 'easy') {
    stage = Math.min(12, stage + 2);
  }

  const days = STAGE_DAYS[stage] ?? 1;
  const dueAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  return {
    stage,
    times,
    lapses,
    dueAt,
    reviewedAt: now,
    resolved: grade === 'easy' && stage >= 4,
  };
}
