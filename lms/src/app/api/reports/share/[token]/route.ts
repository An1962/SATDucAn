import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getStudentSkillMastery } from '@/lib/sat/skill-mastery';

export async function GET(_req: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!token || !/^[a-f0-9]{16,64}$/i.test(token)) {
    return NextResponse.json({ error: 'Mã báo cáo không hợp lệ.' }, { status: 400 });
  }

  const report = await prisma.parentReport.findUnique({
    where: { shareToken: token },
    include: {
      student: { select: { fullName: true } },
      class: { select: { name: true, courseLevel: true, scheduleText: true } },
    },
  });

  if (!report) {
    return NextResponse.json({ error: 'Không tìm thấy báo cáo.' }, { status: 404 });
  }

  if (report.expiresAt && new Date() > report.expiresAt) {
    return NextResponse.json({ error: 'Liên kết báo cáo đã hết hạn.' }, { status: 410 });
  }

  const skillMastery = await getStudentSkillMastery(report.studentId);

  return NextResponse.json({
    report: {
      id: report.id,
      periodLabel: report.periodLabel,
      taComment: report.taComment,
      createdAt: report.createdAt,
      student: report.student,
      class: report.class,
      summary: JSON.parse(report.summaryJson || '{}'),
      skillMastery,
    },
  });
}
