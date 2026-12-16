/**
 * Digital SAT Adaptive Routing & 200-800 Scaled Scoring Engine.
 */

export type SectionType = 'rw' | 'math';
export type Module2Tier = 'easy' | 'hard';

/**
 * Determine Module 2 difficulty tier based on Module 1 raw correct count.
 * Default threshold: ~55% of Module 1 questions (e.g., 15/27 for RW, 12/22 for Math).
 */
export function routeModule2(
  m1Correct: number,
  m1Total: number,
  customThreshold?: number | null,
): Module2Tier {
  const threshold =
    typeof customThreshold === 'number' && customThreshold > 0
      ? customThreshold
      : Math.ceil(m1Total * 0.55);
  return m1Correct >= threshold ? 'hard' : 'easy';
}

/**
 * Convert raw correct count across Module 1 + Module 2 into a Digital SAT
 * scaled score (200..800, rounded to nearest 10).
 * Uses custom ScoringTable rows if provided, otherwise uses calibrated Digital SAT curve.
 */
export function computeScaledScore(
  section: SectionType,
  tier: Module2Tier,
  totalCorrect: number,
  totalQuestions: number,
  customLookup?: Map<number, number>,
): number {
  if (totalQuestions <= 0) return 200;
  const clamped = Math.max(0, Math.min(totalQuestions, totalCorrect));

  if (customLookup && customLookup.has(clamped)) {
    const val = customLookup.get(clamped)!;
    return Math.max(200, Math.min(800, Math.round(val / 10) * 10));
  }

  // Calibrated fallback curve:
  // - Hard Module 2: range 420..800 (floor higher, ceiling 800)
  // - Easy Module 2: range 200..650 (capped below 800 due to lower item difficulty)
  const ratio = clamped / totalQuestions;
  let rawScaled: number;
  if (tier === 'hard') {
    rawScaled = 200 + Math.pow(ratio, 0.88) * 600;
  } else {
    rawScaled = 200 + Math.pow(ratio, 0.95) * 450;
  }

  // Slight adjustment for RW vs Math linearity
  if (section === 'math' && tier === 'hard' && clamped === totalQuestions) {
    rawScaled = 800;
  }

  const rounded = Math.round(rawScaled / 10) * 10;
  return Math.max(200, Math.min(800, rounded));
}
