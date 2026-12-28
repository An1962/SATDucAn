import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { attendanceSummary } from '@/lib/history';
import * as x from 'xlsx';
export async function GET(req: Request) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  const p = new URL(req.url).searchParams,
    studentId = p.get('studentId') || undefined,
    classId = p.get('classId') || undefined;
  if (!studentId && !classId) return new Response(null, { status: 400 });
  const records = await prisma.attendanceRecord.findMany({
    where: { studentId, session: { classId } },
    include: {
      student: { select: { email: true, fullName: true } },
      session: { include: { class: { select: { name: true } } } },
    },
    orderBy: { session: { sessionDate: 'asc' } },
  });
  const settings = await prisma.systemSetting.findMany({
    where: { key: { in: [...new Set(records.map((r) => 'grading/' + r.sessionId))] } },
  });
  const byId = new Map(settings.map((r) => [r.key, JSON.parse(r.value)]));
  const tasks = classId ? await prisma.classTask.findMany({ where: { classId } }) : [];
  const selected = new Set<string>(tasks.map((t) => t.assignmentId));
  for (const b of byId.values()) for (const id of b.ids ?? []) selected.add(id);
  const attempts = await prisma.attempt.findMany({
    where: {
      studentId: studentId ?? {
        in: [
          ...new Set([
            ...records.map((r) => r.studentId),
            ...(await prisma.classMember.findMany({ where: { classId, memberRole: 'student' } })).map(
              (m) => m.userId,
            ),
          ]),
        ],
      },
      status: { in: ['graded', 'submitted'] },
      assignment: classId ? { OR: [{ classId }, { id: { in: [...selected] } }] } : undefined,
    },
    select: {
      student: { select: { fullName: true, email: true } },
      assignment: { select: { title: true } },
      submittedAt: true,
      totalScore: true,
      rawTotal: true,
      rawCorrect: true,
      manualScore: true,
      taFeedback: true,
    },
    orderBy: { submittedAt: 'asc' },
  });
  const book = x.utils.book_new();
  function add(name: string, rows: object[]) {
    x.utils.book_append_sheet(
      book,
      x.utils.json_to_sheet(rows.length ? rows : [{ 'Thông tin': 'Chưa có dữ liệu' }]),
      name,
    );
  }
  add(
    'Chuyên cần',
    attendanceSummary(
      records.map((r) => ({
        id: r.studentId,
        name: r.student.fullName,
        email: r.student.email,
        status: r.status,
      })),
    ),
  );
  const dates = (d: Date | null) => d?.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) || '';
  add(
    'Lịch sử từng buổi',
    records.flatMap((r) => {
      const b = byId.get('grading/' + r.sessionId);
      const rows: Record<string, string>[] =
        b?.rows?.filter((row: Record<string, string>) => row.Email === r.student.email) ?? [];
      const base = {
        Lớp: r.session.class.name,
        Buổi: r.session.topic,
        Ngày: dates(r.session.sessionDate),
        'Học sinh': r.student.fullName,
        Email: r.student.email,
        'Điểm danh': r.status,
        'Ghi chú': r.note,
        'Nhận xét': b?.feedback?.[r.studentId] || '',
      };
      return rows.length ? rows.map((row) => ({ ...base, ...row })) : [base];
    }),
  );
  add(
    'Lượt làm bài',
    attempts.map((a) => ({
      'Học sinh': a.student.fullName,
      Email: a.student.email,
      Bài: a.assignment.title,
      Ngày: dates(a.submittedAt),
      'Điểm SAT': a.totalScore,
      'Điểm thủ công': a.manualScore,
      'Số câu đúng': a.rawTotal ? a.rawCorrect + '/' + a.rawTotal : '',
      'Góp ý': a.taFeedback,
    })),
  );
  return new Response(new Uint8Array(x.write(book, { type: 'buffer', bookType: 'xlsx' })), {
    headers: {
      'Content-Disposition': 'attachment; filename="Bao-cao-ca-khoa.xlsx"',
      'Cache-Control': 'private,no-store',
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
  });
}
