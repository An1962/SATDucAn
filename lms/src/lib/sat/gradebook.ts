export interface GradebookScoreInput {
  taskType: string;
  autoFullScoreOnSubmit?: boolean;
  isSubmitted?: boolean;
  manualScore?: number | null;
  rawCorrect?: number;
  rawTotal?: number;
  totalScore?: number | null;
}

export function resolveManualScore(
  input: { isSubmitted?: boolean; manualScore?: number | null },
  autoFullScoreOnSubmit = true,
): number | null {
  if (typeof input.manualScore === 'number' && Number.isFinite(input.manualScore)) {
    return Math.max(0, Math.min(10, input.manualScore));
  }
  if (input.isSubmitted && autoFullScoreOnSubmit) {
    return 10;
  }
  return null;
}

export function formatMatrixCellLabel(cell: GradebookScoreInput | undefined): string {
  if (!cell) return '—';
  if (cell.taskType === 'webtest') {
    if (cell.totalScore != null) {
      return `${cell.totalScore}/800 (${cell.rawCorrect ?? 0}/${cell.rawTotal ?? 0})`;
    }
    if ((cell.rawTotal ?? 0) > 0) {
      return `${cell.rawCorrect ?? 0}/${cell.rawTotal}`;
    }
    return cell.isSubmitted ? 'Đã nộp' : 'Chưa làm';
  }
  if (cell.manualScore != null) {
    return `${cell.manualScore}/10`;
  }
  return cell.isSubmitted ? 'Đã nộp' : 'Chưa nộp';
}
