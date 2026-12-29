import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import type { SessionUser } from '@/lib/auth';

export async function getTaAssignedClassIds(userId: string): Promise<string[]> {
  const rows = await prisma.classMember.findMany({
    where: { userId, memberRole: 'ta' },
    select: { classId: true },
  });
  return rows.map((r) => r.classId);
}

/**
 * Ensures a TA can only view/grade/manage classes explicitly assigned to them.
 * Admins always have full access.
 */
export async function assertClassAccess(
  user: Pick<SessionUser, 'id' | 'role'>,
  classId: string,
): Promise<NextResponse | null> {
  if (user.role === 'admin') return null;
  if (user.role !== 'ta') {
    return NextResponse.json({ error: 'Không có quyền truy cập lớp học này.' }, { status: 403 });
  }
  const assigned = await prisma.classMember.count({
    where: { classId, userId: user.id, memberRole: 'ta' },
  });
  if (assigned === 0) {
    return NextResponse.json(
      { error: 'Bạn chưa được phân công phụ trách lớp này. Liên hệ Admin để được cấp quyền.' },
      { status: 403 },
    );
  }
  return null;
}

/**
 * Ensures a TA can only view/edit students enrolled in at least one of their assigned classes.
 * Admins always have full access.
 */
export async function assertStudentAccess(
  user: Pick<SessionUser, 'id' | 'role'>,
  studentId: string,
): Promise<NextResponse | null> {
  if (user.role === 'admin') return null;
  if (user.role !== 'ta') {
    return NextResponse.json({ error: 'Không có quyền truy cập hồ sơ học viên này.' }, { status: 403 });
  }
  const classIds = await getTaAssignedClassIds(user.id);
  if (classIds.length === 0) {
    return NextResponse.json(
      { error: 'Tài khoản Trợ giảng chưa được phân công lớp nào.' },
      { status: 403 },
    );
  }
  const enrolled = await prisma.classMember.count({
    where: {
      userId: studentId,
      memberRole: 'student',
      classId: { in: classIds },
    },
  });
  if (enrolled === 0) {
    return NextResponse.json(
      { error: 'Học viên này không thuộc các lớp bạn đang phụ trách.' },
      { status: 403 },
    );
  }
  return null;
}
