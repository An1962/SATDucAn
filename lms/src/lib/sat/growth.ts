export interface StudyStreakSummary {
  currentStreak: number;
  longestStreak: number;
  activeLast7Days: boolean[];
}

export interface ScoreGrowthSummary {
  baselineScore: number | null;
  latestScore: number | null;
  bestScore: number | null;
  delta: number | null;
  attemptCount: number;
}

function vnDayKey(date: Date): string {
  // Format YYYY-MM-DD in Asia/Ho_Chi_Minh (+07:00)
  const shifted = new Date(date.getTime() + 7 * 3600 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function addDays(dayKey: string, deltaDays: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function computeStudyStreak(dates: Date[], now = new Date()): StudyStreakSummary {
  const daySet = new Set(dates.map(vnDayKey));
  const today = vnDayKey(now);

  // Last 7 days [today-6 ... today]
  const activeLast7Days: boolean[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    activeLast7Days.push(daySet.has(addDays(today, offset)));
  }

  // Current streak: count backwards from today (or yesterday if not studied yet today)
  let currentStreak = 0;
  let cursor = daySet.has(today) ? today : addDays(today, -1);
  while (daySet.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  // Longest streak across all sorted active days
  const sorted = [...daySet].sort();
  let longestStreak = 0;
  let run = 0;
  let prev = '';
  for (const day of sorted) {
    if (prev && addDays(prev, 1) === day) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = day;
  }

  return { currentStreak, longestStreak, activeLast7Days };
}

export function computeScoreGrowth(
  points: Array<{ score: number | null }>,
): ScoreGrowthSummary {
  const valid = points.map((p) => p.score).filter((s): s is number => typeof s === 'number' && s > 0);
  if (!valid.length) {
    return { baselineScore: null, latestScore: null, bestScore: null, delta: null, attemptCount: 0 };
  }
  const baselineScore = valid[0];
  const latestScore = valid[valid.length - 1];
  const bestScore = Math.max(...valid);
  const delta = valid.length >= 2 ? latestScore - baselineScore : null;
  return {
    baselineScore,
    latestScore,
    bestScore,
    delta,
    attemptCount: valid.length,
  };
}
