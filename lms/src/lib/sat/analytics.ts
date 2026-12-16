export type AttendanceStatus = 'present' | 'late' | 'absent_excused' | 'absent_unexcused';

export function calculateAttendanceRate(statuses: string[]): {
  totalSessions: number;
  presentCount: number;
  lateCount: number;
  absentExcusedCount: number;
  absentUnexcusedCount: number;
  attendanceRatePercent: number;
} {
  const totalSessions = statuses.length;
  let presentCount = 0;
  let lateCount = 0;
  let absentExcusedCount = 0;
  let absentUnexcusedCount = 0;

  for (const s of statuses) {
    if (s === 'present') presentCount++;
    else if (s === 'late') lateCount++;
    else if (s === 'absent_excused') absentExcusedCount++;
    else if (s === 'absent_unexcused') absentUnexcusedCount++;
  }

  // Present and late count as attended; excused/unexcused do not
  const attended = presentCount + lateCount;
  const attendanceRatePercent =
    totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 100;

  return {
    totalSessions,
    presentCount,
    lateCount,
    absentExcusedCount,
    absentUnexcusedCount,
    attendanceRatePercent,
  };
}

export function extractTopWeakSkills(skills: string[], limit = 4): Array<{ skill: string; count: number }> {
  const counts = new Map<string, number>();
  for (const raw of skills) {
    const sk = raw.trim() || 'General';
    counts.set(sk, (counts.get(sk) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
