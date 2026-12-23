export type Mark = {
  attemptId: string | null;
  status: string;
  rawCorrect: number;
  rawTotal: number;
  totalScore: number | null;
  manualScore: number | null;
  taFeedback: string;
  submittedAt?: string | null;
};
export type Book = {
  ids: string[];
  titles: Record<string, { title: string; taskType: string }>;
  cells: Record<string, Record<string, Mark>>;
  comments: Record<string, string>;
  feedback: Record<string, string>;
  rows: Record<string, string>[];
};
export function isComplete(status?: string) {
  return status === 'submitted' || status === 'graded';
}
export function scoreText(mark: {
  status?: string;
  taskType: string;
  manualScore: number | null;
  totalScore: number | null;
  rawCorrect: number;
  rawTotal: number;
}) {
  if (mark.status && !isComplete(mark.status))
    return mark.status === 'in_progress'
      ? 'Đang làm'
      : mark.status === 'missing' && mark.manualScore === 0
        ? 'Chưa nộp (0)'
        : 'Chưa nộp';
  if (mark.taskType === 'manual_task')
    return mark.manualScore == null ? 'Đã nộp · Chờ chấm' : mark.manualScore + '/10';
  return (
    (mark.totalScore != null ? mark.totalScore + '/800 · ' : '') +
    mark.rawCorrect +
    '/' +
    mark.rawTotal +
    ' đúng'
  );
}
export const emptyMark: Mark = {
  attemptId: null,
  status: 'not_started',
  rawCorrect: 0,
  rawTotal: 0,
  totalScore: null,
  manualScore: null,
  taFeedback: '',
};
