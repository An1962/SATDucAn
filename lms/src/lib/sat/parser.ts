/**
 * Ported from SATDucAn `sat-parser` (index.html) to TypeScript.
 * Shared between Server (grading, bulk import) and Client (preview).
 */

export type QuestionType = 'mcq' | 'spr';
export type GradeStatus = 'unanswered' | 'ungraded' | 'correct' | 'incorrect';

export interface ParseIssue {
  severity: 'error' | 'warning';
  message: string;
  questionIndex?: number;
  sourceNumber?: string;
}

export interface ParsedQuestion {
  id: string;
  type: QuestionType;
  stem: string;
  stimulus: string;
  options: Record<'A' | 'B' | 'C' | 'D', string>;
  correct: string;
  explAnswer: string;
  sourceNumber: string;
  issues: ParseIssue[];
  sourceText: string;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  issues: ParseIssue[];
  preamble: string;
  stats: {
    total: number;
    mcq: number;
    spr: number;
    withAnswers: number;
    withoutAnswers: number;
    errors: number;
    warnings: number;
  };
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;
const HEADER = /^\s*(?:#{1,6}\s*)?(?:\*\*|__)?\s*(?:Câu|Cau|Question)\s+(\d+)\s*(?:\*\*|__)?\s*[:.)\-–—]?\s*(?:\*\*|__)?\s*(.*)$/iu;
const ANSWER = /^\s*(?:\*\*|__)?\s*(?:Đáp\s+án(?:\s+đúng)?|Dap\s+an(?:\s+dung)?|Correct\s+answer|Answer)\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/iu;
const EXPLANATION = /^\s*(?:\*\*|__)?\s*(?:Lời\s+giải|Loi\s+giai|Giải\s+thích|Giai\s+thich|Explanation|Solution)\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/iu;
const PASSAGE = /^\s*(?:\*\*|__)?\s*(?:Bài\s+đọc|Bai\s+doc|Passage|Dữ\s+kiện|Du\s+kien)\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/iu;
const STEM = /^\s*(?:\*\*|__)?\s*(?:Câu\s+hỏi|Cau\s+hoi|Question)\s*(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*)$/iu;
const OPTION = /^\s*(?:[-•]\s*)?(?:\*\*|__)?\s*([A-D])\s*(?:[.):]|(?=\*\*|__))\s*(?:\*\*|__)?\s*(.*)$/u;

function cleanSource(value: string): string {
  return String(value == null ? '' : value)
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200B\uFEFF]/g, '');
}

function cleanEdges(value: string): string {
  return value.replace(/^\n+|\n+$/g, '').trim();
}

function unbold(value: string): string {
  const s = value.trim();
  if ((s.startsWith('**') && s.endsWith('**')) || (s.startsWith('__') && s.endsWith('__'))) {
    return s.slice(2, -2).trim();
  }
  return s;
}

function makeId(text: string, index: number): string {
  let n = 2166136261;
  for (let i = 0; i < text.length; i++) {
    n = Math.imul(n ^ text.charCodeAt(i), 16777619);
  }
  return 'parsed-' + (index + 1) + '-' + (n >>> 0).toString(36);
}

function addIssue(q: ParsedQuestion, severity: 'error' | 'warning', message: string): void {
  q.issues.push({ severity, message });
}

function expandInline(line: string): string[] {
  const found: Array<{ letter: string; start: number; end: number }> = [];
  const re = /(^|[\t ])(?:\*\*([A-D])\*\*|__([A-D])__|([A-D])[.):])(?=[\t ]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const letter = m[2] || m[3] || m[4];
    found.push({ letter, start: m.index + m[1].length, end: re.lastIndex });
  }
  if (found.length !== 4 || found.map((x) => x.letter).join('') !== 'ABCD') {
    if (
      found.length === 1 &&
      found[0].letter === 'A' &&
      line.slice(0, found[0].start).trimEnd().endsWith('?')
    ) {
      return [line.slice(0, found[0].start).trim(), 'A. ' + line.slice(found[0].end).trim()];
    }
    return [line];
  }
  const out: string[] = [];
  const before = line.slice(0, found[0].start).trim();
  if (before) out.push(before);
  found.forEach((x, i) => {
    out.push(
      x.letter + '. ' + line.slice(x.end, found[i + 1] ? found[i + 1].start : line.length).trim(),
    );
  });
  return out;
}

function splitStimulusAndStem(q: ParsedQuestion, explicitStem: boolean): void {
  if (explicitStem || q.stimulus || !q.stem) return;
  const raw = q.stem;
  const prompts =
    /\b(?:Which\s+(?:choice|of\s+the\s+following|statement|finding|conclusion|answer|option)|What\s+(?:is|are|does|do|can|would|best)|How\s+(?:does|do|many|much|can|would|is)|Why\s+(?:does|do|is|would)|According\s+to\s+the\s+text|Based\s+on\s+the\s+(?:text|passage|table|graph|data))/gi;
  let split = -1;
  let m: RegExpExecArray | null;
  while ((m = prompts.exec(raw))) {
    const before = raw.slice(0, m.index);
    const remainder = raw.slice(m.index);
    if (before.trim().length >= 24 && /\?/.test(remainder)) {
      split = m.index;
    }
  }
  if (split < 0) {
    const lastBreak = raw.lastIndexOf('\n');
    const tail = raw.slice(lastBreak + 1).trim();
    if (lastBreak > 30 && tail.endsWith('?') && tail.length >= 12 && !tail.startsWith('|')) {
      split = lastBreak + 1;
    }
  }
  if (split > 0) {
    const passage = cleanEdges(raw.slice(0, split));
    const stem = cleanEdges(raw.slice(split));
    if (passage && stem) {
      q.stimulus = passage;
      q.stem = stem;
    }
  }
}

function hasUnnumberedChoices(source: string): boolean {
  const lines = source.split('\n').flatMap(expandInline);
  const found = new Set<string>();
  for (const line of lines) {
    const m = OPTION.exec(line);
    if (m) found.add(m[1]);
  }
  return LETTERS.every((l) => found.has(l));
}

function parseBlock(
  block: { number: string; lines: string[]; sourceText?: string; inferredHeader?: boolean },
  index: number,
): ParsedQuestion {
  const q: ParsedQuestion = {
    id: makeId(block.sourceText || block.lines.join('\n'), index),
    type: 'spr',
    stem: '',
    stimulus: '',
    options: { A: '', B: '', C: '', D: '' },
    correct: '',
    explAnswer: '',
    sourceNumber: block.number,
    issues: [],
    sourceText: block.sourceText || '',
  };

  const pieces: Record<'stimulus' | 'stem' | 'A' | 'B' | 'C' | 'D' | 'answer' | 'expl', string[]> = {
    stimulus: [],
    stem: [],
    A: [],
    B: [],
    C: [],
    D: [],
    answer: [],
    expl: [],
  };

  let section: keyof typeof pieces = 'stem';
  let hasExplicitStem = false;
  let hasAnswerMarker = false;
  const labels: string[] = [];

  const expandedLines = block.lines.flatMap(expandInline);
  for (const line of expandedLines) {
    let m: RegExpExecArray | null;
    if ((m = PASSAGE.exec(line))) {
      section = 'stimulus';
      if (m[1]) pieces.stimulus.push(m[1]);
      continue;
    }
    if ((m = STEM.exec(line))) {
      section = 'stem';
      hasExplicitStem = true;
      if (m[1]) pieces.stem.push(m[1]);
      continue;
    }
    if ((m = OPTION.exec(line))) {
      const letter = m[1] as 'A' | 'B' | 'C' | 'D';
      section = letter;
      labels.push(letter);
      if (m[2]) pieces[letter].push(m[2]);
      continue;
    }
    if ((m = ANSWER.exec(line))) {
      section = 'answer';
      hasAnswerMarker = true;
      if (m[1]) pieces.answer.push(m[1]);
      continue;
    }
    if ((m = EXPLANATION.exec(line))) {
      section = 'expl';
      if (m[1]) pieces.expl.push(m[1]);
      continue;
    }
    pieces[section].push(line);
  }

  q.stimulus = cleanEdges(pieces.stimulus.join('\n'));
  q.stem = cleanEdges(pieces.stem.join('\n'));
  q.explAnswer = cleanEdges(pieces.expl.join('\n'));
  q.correct = unbold(cleanEdges(pieces.answer.join('\n')));
  LETTERS.forEach((letter) => {
    q.options[letter] = cleanEdges(pieces[letter].join('\n'));
  });
  splitStimulusAndStem(q, hasExplicitStem);

  if (labels.length) {
    q.type = 'mcq';
    for (const letter of LETTERS) {
      if (!labels.includes(letter)) addIssue(q, 'error', 'Thiếu lựa chọn ' + letter + '.');
      else if (!q.options[letter]) addIssue(q, 'error', 'Lựa chọn ' + letter + ' chưa có nội dung.');
    }
    const unique = [...new Set(labels)];
    if (unique.join('') !== LETTERS.filter((x) => unique.includes(x)).join('')) {
      addIssue(q, 'warning', 'Thứ tự lựa chọn khác A–B–C–D; bản xem trước đã sắp xếp lại theo nhãn.');
    }
    if (q.correct) {
      const letter = q.correct.match(/^\(?([A-D])\)?[.)]?$/i);
      const descriptive = q.correct.match(/^\(?([A-D])\)?\s*(?:[.\-–—:]\s*\S.*|\(.+\))$/is);
      if (letter) {
        q.correct = letter[1].toUpperCase();
      } else if (descriptive) {
        q.correct = descriptive[1].toUpperCase();
        addIssue(
          q,
          'warning',
          'Đã nhận đáp án ' + q.correct + ' từ dòng có phần diễn giải; hãy kiểm tra trước khi thêm câu.',
        );
      } else {
        addIssue(q, 'error', 'Đáp án trắc nghiệm phải là một chữ A, B, C hoặc D.');
      }
    }
  } else if (!hasAnswerMarker) {
    addIssue(q, 'warning', 'Không có lựa chọn A–D hoặc dòng Đáp án:; tạm nhận diện là câu điền đáp án.');
  }

  if (!q.stem) {
    if (q.stimulus && !hasExplicitStem) {
      addIssue(q, 'error', 'Có bài đọc nhưng thiếu nội dung Câu hỏi:.');
    } else {
      addIssue(q, 'error', 'Câu hỏi chưa có nội dung.');
    }
  }
  if (!q.correct) {
    addIssue(q, 'warning', 'Chưa có đáp án đúng; câu này sẽ được ghi nhận là chưa chấm.');
  }

  return q;
}

export function parse(value: string): ParseResult {
  const source = cleanSource(value);
  const blocks: Array<{ number: string; lines: string[]; sourceLines: string[]; sourceText?: string; inferredHeader?: boolean }> = [];
  const preambleLines: string[] = [];
  let current: (typeof blocks)[number] | null = null;

  for (const line of source.split('\n')) {
    const m = HEADER.exec(line);
    if (m) {
      if (current) blocks.push(current);
      current = { number: m[1], lines: m[2] ? [m[2]] : [], sourceLines: [line] };
    } else if (current) {
      current.lines.push(line);
      current.sourceLines.push(line);
    } else {
      preambleLines.push(line);
    }
  }
  if (current) blocks.push(current);

  if (!blocks.length && source.trim() && hasUnnumberedChoices(source)) {
    blocks.push({
      number: '1',
      lines: source.split('\n'),
      sourceLines: source.split('\n'),
      inferredHeader: true,
    });
    preambleLines.length = 0;
  }

  blocks.forEach((b) => {
    b.sourceText = b.sourceLines.join('\n').trim();
  });

  const questions = blocks.map(parseBlock);
  blocks.forEach((block, i) => {
    if (block.inferredHeader) {
      addIssue(
        questions[i],
        'warning',
        'Đã nhận diện câu không đánh số từ các lựa chọn A–D. Kiểm tra phần bài đọc và câu hỏi trước khi thêm.',
      );
    }
  });

  const issues: ParseIssue[] = [];
  const preamble = preambleLines.join('\n').trim();
  if (source.trim() && !questions.length) {
    issues.push({
      severity: 'error',
      message: 'Chưa tìm thấy tiêu đề câu hỏi. Bắt đầu mỗi câu bằng Câu 1: hoặc Question 1:.',
    });
  }
  if (preamble && questions.length) {
    issues.push({
      severity: 'warning',
      message: 'Phần văn bản trước câu đầu tiên được giữ riêng, chưa đưa vào câu hỏi.',
    });
  }

  const seen = new Set<string>();
  questions.forEach((q, i) => {
    const num = q.sourceNumber.replace(/^0+(?=\d)/, '');
    if (seen.has(num)) {
      addIssue(q, 'warning', 'Số câu ' + q.sourceNumber + ' bị lặp trong văn bản; các câu vẫn được giữ riêng.');
    }
    seen.add(num);
    q.issues.forEach((x) => issues.push({ ...x, questionIndex: i, sourceNumber: q.sourceNumber }));
  });

  return {
    questions,
    issues,
    preamble,
    stats: {
      total: questions.length,
      mcq: questions.filter((q) => q.type === 'mcq').length,
      spr: questions.filter((q) => q.type === 'spr').length,
      withAnswers: questions.filter((q) => !!q.correct).length,
      withoutAnswers: questions.filter((q) => !q.correct).length,
      errors: issues.filter((x) => x.severity === 'error').length,
      warnings: issues.filter((x) => x.severity === 'warning').length,
    },
  };
}

export function normalizeText(value: unknown): string {
  return String(value == null ? '' : value)
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi');
}

export function parseNumber(value: unknown): number {
  let text = String(value == null ? '' : value)
    .trim()
    .replace(/[−–﹣－]/g, '-')
    .replace(/\u00a0/g, ' ');
  if (!text) return NaN;

  const wrappers = [
    /^\$\$([\s\S]+)\$\$$/,
    /^\$([^$]+)\$$/,
    /^\\\(([\s\S]+)\\\)$/,
    /^\\\[([\s\S]+)\\\]$/,
  ];
  for (const wrapper of wrappers) {
    const match = wrapper.exec(text);
    if (match) {
      text = match[1].trim();
      break;
    }
  }

  const decimal = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/;
  function atom(s: string): number {
    const t = s.trim();
    if (!decimal.test(t)) return NaN;
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
  }

  const texFraction =
    /^([+-]?)\s*\\(?:frac|dfrac|tfrac)\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}$/.exec(text);
  if (texFraction) {
    const a = atom(texFraction[2]);
    const b = atom(texFraction[3]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return NaN;
    const n = ((texFraction[1] === '-' ? -1 : 1) * a) / b;
    return Number.isFinite(n) ? n : NaN;
  }

  if (text.includes('/')) {
    const parts = text.split('/');
    if (parts.length !== 2) return NaN;
    const a = atom(parts[0]);
    const b = atom(parts[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return NaN;
    const n = a / b;
    return Number.isFinite(n) ? n : NaN;
  }

  return atom(text);
}

export function grade(question: { type: string; correct?: string | null }, user: unknown): GradeStatus {
  const response = String(user == null ? '' : user).trim();
  if (!response) return 'unanswered';
  const key = String(question.correct == null ? '' : question.correct).trim();
  if (!key) return 'ungraded';

  if (question.type === 'mcq') {
    if (!/^[A-D]$/i.test(key)) return 'ungraded';
    return response.toUpperCase() === key.toUpperCase() ? 'correct' : 'incorrect';
  }

  const alternatives = key
    .split(/\/\/|[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!alternatives.length) return 'ungraded';

  const userNumber = parseNumber(response);
  for (const accepted of alternatives) {
    const acceptedNumber = parseNumber(accepted);
    if (Number.isFinite(userNumber) && Number.isFinite(acceptedNumber)) {
      const tolerance =
        32 * Number.EPSILON * Math.max(Number.MIN_VALUE, Math.abs(userNumber), Math.abs(acceptedNumber));
      if (userNumber === acceptedNumber || Math.abs(userNumber - acceptedNumber) <= tolerance) {
        return 'correct';
      }
    } else if (normalizeText(response) === normalizeText(accepted)) {
      return 'correct';
    }
  }
  return 'incorrect';
}

export const SatParser = { parse, parseNumber, normalizeText, grade };
