import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertStudentAccess } from '@/lib/staff-scope';
import { cleanPhone, cleanPhoneList, parseEmailList } from '@/lib/roster';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const denied = await assertStudentAccess(auth.user, id);
  if (denied) return denied;
  if (!(await prisma.user.count({ where: { id, role: 'student' } })))
    return NextResponse.json({ error: 'Không có học sinh này.' }, { status: 404 });
  const [student, allCourses, allClasses] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isLocked: true,
        source: true,
        phone: true,
        parentName: true,
        parentPhone: true,
        parentEmail: true,
        targetScore: true,
        createdAt: true,
        sessions: {
          orderBy: { lastActiveAt: 'desc' },
          take: 20,
        },
        enrollments: {
          include: { course: { select: { id: true, title: true, slug: true, isFree: true } } },
          orderBy: { createdAt: 'desc' },
        },
        classMemberships: {
          include: { class: { select: { id: true, name: true, courseLevel: true } } },
          orderBy: { joinedAt: 'desc' },
        },
        attempts: {
          include: { assignment: { select: { id: true, title: true, taskType: true } } },
          orderBy: { startedAt: 'desc' },
          take: 50,
        },
        attendanceRecords: {
          select: { status: true },
        },
      },
    }),
    prisma.course.findMany({
      where: { status: { not: 'archived' } },
      select: { id: true, title: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.class.findMany({
      where: { status: 'active' },
      select: { id: true, name: true, courseLevel: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!student) {
    return NextResponse.json({ error: 'Không tìm thấy học viên.' }, { status: 404 });
  }

  return NextResponse.json({ student, allCourses, allClasses });
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const denied = await assertStudentAccess(auth.user, id);
  if (denied) return denied;
  if (!(await prisma.user.count({ where: { id, role: 'student' } })))
    return NextResponse.json({ error: 'Không có học sinh này.' }, { status: 404 });
  try {
    const body = await req.json();
    const action = String(body?.action || '');

    if (action === 'update_info') {
      const normalizedParentEmails =
        body?.parentEmail != null
          ? parseEmailList(body.parentEmail).join(', ') || null
          : undefined;
      const updated = await prisma.user.update({
        where: { id },
        data: {
          fullName: String(body?.fullName || '').trim() || undefined,
          phone: body?.phone != null ? cleanPhone(body.phone) : undefined,
          parentName: body?.parentName == null ? undefined : String(body.parentName).trim() || null,
          parentPhone: body?.parentPhone != null ? cleanPhoneList(body.parentPhone) : undefined,
          parentEmail: normalizedParentEmails,
          targetScore: body?.targetScore ? Number(body.targetScore) : null,
        },
      });
      return NextResponse.json({ student: { ...updated, passwordHash: undefined } });
    }

    if (action === 'toggle_lock') {
      const nextLocked = Boolean(body?.isLocked);
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id },
          data: { isLocked: nextLocked },
        });
        if (nextLocked) {
          await tx.userSession.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      });
      return NextResponse.json({ ok: true, isLocked: nextLocked });
    }

    if (action === 'reset_password') {
      const newPassword = String(body?.newPassword || '');
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'Mật khẩu tối thiểu 6 ký tự.' }, { status: 400 });
      }
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.$transaction([
        prisma.user.update({ where: { id }, data: { passwordHash } }),
        prisma.userSession.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      return NextResponse.json({ ok: true });
    }

    if (action === 'revoke_session') {
      const sessionId = String(body?.sessionId || '');
      await prisma.userSession.updateMany({
        where: { id: sessionId, userId: id },
        data: { revokedAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'revoke_all_sessions') {
      await prisma.userSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'add_enrollment') {
      const courseId = String(body?.courseId || '').trim();
      if (!courseId) return NextResponse.json({ error: 'Thiếu courseId.' }, { status: 400 });
      await prisma.enrollment.upsert({
        where: { userId_courseId: { userId: id, courseId } },
        update: { source: 'admin_created', expiresAt: null },
        create: { userId: id, courseId, source: 'admin_created' },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'extend_enrollment') {
      const enrollmentId = String(body?.enrollmentId || '');
      const existing = await prisma.enrollment.findUnique({ where: { id: enrollmentId, userId: id } });
      const base = existing?.expiresAt && existing.expiresAt > new Date() ? existing.expiresAt : new Date();
      const nextExp = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
      await prisma.enrollment.update({
        where: { id: enrollmentId, userId: id },
        data: { expiresAt: nextExp },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'remove_enrollment') {
      const enrollmentId = String(body?.enrollmentId || '');
      await prisma.enrollment.delete({ where: { id: enrollmentId, userId: id } });
      return NextResponse.json({ ok: true });
    }

    if (action === 'assign_class') {
      const classId = String(body?.classId || '').trim();
      if (!classId) return NextResponse.json({ error: 'Thiếu classId.' }, { status: 400 });
      await prisma.classMember.upsert({
        where: { classId_userId: { classId, userId: id } },
        update: { memberRole: 'student' },
        create: { classId, userId: id, memberRole: 'student' },
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'remove_class') {
      const membershipId = String(body?.membershipId || '');
      await prisma.classMember.delete({ where: { id: membershipId, userId: id } });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
  } catch (err) {
    console.error('Update student error:', err);
    return NextResponse.json({ error: 'Không thể cập nhật học viên.' }, { status: 500 });
  }
}
