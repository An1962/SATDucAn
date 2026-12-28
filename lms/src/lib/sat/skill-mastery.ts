import { prisma } from '@/lib/db';

export type SatSection = 'rw' | 'math';

export interface DomainStat {
  domain: string;
  labelVi: string;
  section: SatSection;
  correct: number;
  total: number;
  accuracyPercent: number;
  level: 'strong' | 'developing' | 'needs_focus';
}

export interface SkillMasterySummary {
  rw: DomainStat[];
  math: DomainStat[];
  totalAnswered: number;
  overallAccuracy: number;
  strongest: DomainStat | null;
  weakest: DomainStat | null;
}

interface DomainDef {
  domain: string;
  labelVi: string;
  section: SatSection;
  patterns: RegExp[];
}

const RW_DOMAINS: DomainDef[] = [
  {
    domain: 'Information and Ideas',
    labelVi: 'Thông tin & Ý tưởng',
    section: 'rw',
    patterns: [
      /information\s*(and|&)\s*ideas/i,
      /central\s*idea/i,
      /command\s*of\s*evidence/i,
      /inference/i,
      /quantitative/i,
      /textual\s*evidence/i,
      /detail/i,
      /ý chính|suy luận|bằng chứng/i,
    ],
  },
  {
    domain: 'Craft and Structure',
    labelVi: 'Cấu trúc & Từ vựng ngữ cảnh',
    section: 'rw',
    patterns: [
      /craft\s*(and|&)\s*structure/i,
      /words?\s*in\s*context/i,
      /vocab/i,
      /text\s*structure/i,
      /purpose/i,
      /cross[-\s]*text/i,
      /function/i,
      /từ vựng|cấu trúc|mục đích/i,
    ],
  },
  {
    domain: 'Expression of Ideas',
    labelVi: 'Diễn đạt & Liên kết ý',
    section: 'rw',
    patterns: [
      /expression\s*of\s*ideas/i,
      /rhetorical\s*synthesis/i,
      /transition/i,
      /notes/i,
      /chuyển ý|tổng hợp|diễn đạt/i,
    ],
  },
  {
    domain: 'Standard English Conventions',
    labelVi: 'Ngữ pháp & Quy chuẩn tiếng Anh',
    section: 'rw',
    patterns: [
      /standard\s*english/i,
      /convention/i,
      /boundar/i,
      /form[,\s]*structure/i,
      /punctuation/i,
      /grammar/i,
      /verb|pronoun|modifier|clause|subject/i,
      /ngữ pháp|dấu câu/i,
    ],
  },
];

const MATH_DOMAINS: DomainDef[] = [
  {
    domain: 'Algebra',
    labelVi: 'Đại số tuyến tính',
    section: 'math',
    patterns: [
      /^algebra$/i,
      /linear/i,
      /system(s)?\s*of\s*(two\s*)?(linear\s*)?equation/i,
      /inequalit/i,
      /slope/i,
      /tuyến tính|hệ phương trình|bất phương trình/i,
    ],
  },
  {
    domain: 'Advanced Math',
    labelVi: 'Toán nâng cao (Hàm số & Đa thức)',
    section: 'math',
    patterns: [
      /advanced\s*math/i,
      /nonlinear/i,
      /quadratic/i,
      /polynomial/i,
      /exponential/i,
      /equivalent\s*expression/i,
      /radical|rational|parabola|function/i,
      /bậc hai|đa thức|hàm mũ|hàm số/i,
    ],
  },
  {
    domain: 'Problem-Solving and Data Analysis',
    labelVi: 'Giải toán thực tế & Xác suất thống kê',
    section: 'math',
    patterns: [
      /problem[-\s]*solving/i,
      /data\s*analysis/i,
      /ratio|rate|proportion|percent/i,
      /probabilit|statistic|mean|median|standard\s*deviation|scatterplot|margin\s*of\s*error|unit/i,
      /xác suất|thống kê|tỷ lệ|phần trăm/i,
    ],
  },
  {
    domain: 'Geometry and Trigonometry',
    labelVi: 'Hình học & Lượng giác',
    section: 'math',
    patterns: [
      /geometr/i,
      /trigonometr/i,
      /triangle|circle|angle|area|volume|polygon|sin|cos|tan|radian/i,
      /hình học|lượng giác|tam giác|đường tròn|thể tích|diện tích/i,
    ],
  },
];

export function classifyCollegeBoardDomain(
  sectionRaw: string,
  skillRaw: string,
): { domain: string; labelVi: string; section: SatSection } {
  const section: SatSection = sectionRaw.toLowerCase() === 'math' ? 'math' : 'rw';
  const skill = String(skillRaw || '').trim();
  const list = section === 'math' ? MATH_DOMAINS : RW_DOMAINS;

  if (skill) {
    for (const def of list) {
      if (def.patterns.some((re) => re.test(skill))) {
        return { domain: def.domain, labelVi: def.labelVi, section };
      }
    }
  }

  return section === 'math'
    ? { domain: 'Algebra', labelVi: 'Đại số tuyến tính', section: 'math' }
    : { domain: 'Information and Ideas', labelVi: 'Thông tin & Ý tưởng', section: 'rw' };
}

export function summarizeSkillMastery(
  answers: Array<{ section: string; skill: string; isCorrect: boolean }>,
): SkillMasterySummary {
  const buckets = new Map<string, { domain: string; labelVi: string; section: SatSection; correct: number; total: number }>();

  for (const ans of answers) {
    const mapped = classifyCollegeBoardDomain(ans.section, ans.skill);
    const key = `${mapped.section}:${mapped.domain}`;
    const entry = buckets.get(key) || { ...mapped, correct: 0, total: 0 };
    entry.total += 1;
    if (ans.isCorrect) entry.correct += 1;
    buckets.set(key, entry);
  }

  const toStat = (b: { domain: string; labelVi: string; section: SatSection; correct: number; total: number }): DomainStat => {
    const accuracyPercent = b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0;
    const level: DomainStat['level'] =
      accuracyPercent >= 80 ? 'strong' : accuracyPercent >= 60 ? 'developing' : 'needs_focus';
    return { ...b, accuracyPercent, level };
  };

  const rwOrder = RW_DOMAINS.map((d) => d.domain);
  const mathOrder = MATH_DOMAINS.map((d) => d.domain);

  const rw = rwOrder
    .map((dom) => buckets.get(`rw:${dom}`))
    .filter((b): b is NonNullable<typeof b> => Boolean(b && b.total > 0))
    .map(toStat);

  const math = mathOrder
    .map((dom) => buckets.get(`math:${dom}`))
    .filter((b): b is NonNullable<typeof b> => Boolean(b && b.total > 0))
    .map(toStat);

  const all = [...rw, ...math];
  const totalAnswered = all.reduce((sum, d) => sum + d.total, 0);
  const totalCorrect = all.reduce((sum, d) => sum + d.correct, 0);
  const overallAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

  const strongest = [...all].sort((a, b) => b.accuracyPercent - a.accuracyPercent || b.total - a.total)[0] ?? null;
  const weakest =
    all.length > 1
      ? [...all].sort((a, b) => a.accuracyPercent - b.accuracyPercent || b.total - a.total)[0] ?? null
      : null;

  return { rw, math, totalAnswered, overallAccuracy, strongest, weakest };
}

export async function getStudentSkillMastery(studentId: string): Promise<SkillMasterySummary> {
  const rows = await prisma.attemptAnswer.findMany({
    where: {
      attempt: {
        studentId,
        status: { in: ['submitted', 'graded'] },
      },
      userAnswer: { not: '' },
    },
    select: {
      isCorrect: true,
      question: {
        select: {
          skill: true,
          module: { select: { section: true } },
        },
      },
    },
  });

  return summarizeSkillMastery(
    rows.map((r) => ({
      section: r.question.module.section,
      skill: r.question.skill,
      isCorrect: r.isCorrect,
    })),
  );
}
