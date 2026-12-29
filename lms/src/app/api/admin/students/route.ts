import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { getTaAssignedClassIds } from '@/lib/staff-scope';
import { cleanPhone } from '@/lib/roster';

export async function GET(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const tab = req.nextUrl.searchParams.get('tab') || 'all';
  const q = (req.nextUrl.searchParams.get('q') || '').trim();

  const whereClause: Record<string, unknown> = { role: 'student' };
  if (auth.user.role === 'ta') {
    const taClassIds = await getTaAssignedClassIds(auth.user.id);
    whereClause.classMemberships = { some: { classId: { in: taClassIds }, memberRole: 'student' } };
  }
  if (tab === 'self_registered') {
    whereClause.source = 'self_registered';
  } else if (tab === 'admin_created') {
    whereClause.source = { in: ['admin_created', 'imported'] };
  } else if (tab === 'locked') {
    whereClause.isLocked = true;
  } else if (tab === 'has_parent_email') {
    whereClause.AND = [{ parentEmail: { not: null } }, { parentEmail: { contains: '@' } }];
  } else if (tab === 'missing_parent_email') {
    whereClause.AND = [
      {
        OR: [{ parentEmail: null }, { parentEmail: '' }, { NOT: { parentEmail: { contains: '@' } } }],
      },
    ];
  }

  if (q) {
    const compactPhone = cleanPhone(q);
    const searchOr = [
      { fullName: { contains: q } },
      { email: { contains: q } },
      { phone: { contains: compactPhone || q } },
      { parentPhone: { contains: compactPhone || q } },
    ];
    if (Array.isArray(whereClause.AND)) {
      (whereClause.AND as unknown[]).push({ OR: searchOr });
    } else {
      whereClause.OR = searchOr;
    }
  }

  const [students, classes, courses] = await Promise.all([
    prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        parentName: true,
        parentPhone: true,
        parentEmail: true,
        source: true,
        isLocked: true,
        targetScore: true,
        createdAt: true,
        classMemberships: {
          include: { class: { select: { id: true, name: true } } },
        },
        _count: { select: { enrollments: true, attempts: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    prisma.class.findMany({
      where: { status: 'active' },
      select: { id: true, name: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.course.findMany({
      where: { status: { not: 'archived' } },
      select: { id: true, title: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return NextResponse.json({ students, classes, courses });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const fullName = String(body?.fullName || '').trim();
    const email = String(body?.email || '')
      .trim()
      .toLowerCase();
    const password = String(body?.password || '');
    if (password.length < 8) return NextResponse.json({ error: 'Mật khẩu cần từ 8 ký tự.' }, { status: 400 });
    const phone = cleanPhone(body?.phone);
    const parentPhone = cleanPhone(body?.parentPhone);
    const parentEmail = body?.parentEmail ? String(body.parentEmail).trim() : null;
    const targetScore = body?.targetScore ? Number(body.targetScore) : null;
    const classId = body?.classId ? String(body.classId).trim() : '';
    const courseId = body?.courseId ? String(body.courseId).trim() : '';

    if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Vui lòng nhập Họ tên và Email hợp lệ.' }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Email này đã tồn tại trong hệ thống.' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash,
        role: 'student',
        source: 'admin_created',
        phone,
        parentName: String(body.parentName || '').trim() || null,
        parentPhone,
        parentEmail,
        targetScore,
        classMemberships: classId ? { create: { classId, memberRole: 'student' } } : undefined,
        enrollments: courseId ? { create: { courseId, source: 'admin_created' } } : undefined,
      },
    });

    return NextResponse.json({ student: { ...created, passwordHash: undefined } }, { status: 201 });
  } catch (err) {
    console.error('Create student error:', err);
    return NextResponse.json({ error: 'Không thể tạo học viên mới.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const action = String(body?.action || '');
    const studentIds: string[] = Array.isArray(body?.studentIds)
      ? body.studentIds.map((id: unknown) => String(id)).filter(Boolean)
      : [];

    if (!studentIds.length) {
      return NextResponse.json({ error: 'Chưa chọn học viên nào.' }, { status: 400 });
    }

    // Ensure only real student accounts are affected
    const validStudents = await prisma.user.findMany({
      where: { id: { in: studentIds }, role: 'student' },
      select: { id: true },
    });
    const ids = validStudents.map((s) => s.id);
    if (!ids.length) {
      return NextResponse.json({ error: 'Không tìm thấy học viên hợp lệ.' }, { status: 404 });
    }

    if (action === 'add_to_class') {
      const classId = String(body?.classId || '');
      if (!classId) return NextResponse.json({ error: 'Vui lòng chọn lớp học.' }, { status: 400 });
      await prisma.$transaction(
        ids.map((userId) =>
          prisma.classMember.upsert({
            where: { classId_userId: { classId, userId } },
            update: {},
            create: { classId, userId, memberRole: 'student' },
          }),
        ),
      );
      return NextResponse.json({ ok: true, count: ids.length });
    }

    if (action === 'enroll_course') {
      const courseId = String(body?.courseId || '');
      if (!courseId) return NextResponse.json({ error: 'Vui lòng chọn khóa học.' }, { status: 400 });
      await prisma.$transaction(
        ids.map((userId) =>
          prisma.enrollment.upsert({
            where: { userId_courseId: { userId, courseId } },
            update: {},
            create: { userId, courseId, source: 'admin_created' },
          }),
        ),
      );
      return NextResponse.json({ ok: true, count: ids.length });
    }

    if (action === 'toggle_lock') {
      const isLocked = Boolean(body?.isLocked);
      await prisma.$transaction(async (tx) => {
        await tx.user.updateMany({ where: { id: { in: ids } }, data: { isLocked } });
        if (isLocked) {
          await tx.userSession.updateMany({
            where: { userId: { in: ids }, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      });
      return NextResponse.json({ ok: true, count: ids.length });
    }

    if (action === 'bulk_delete') {
      if (auth.user.role !== 'admin') {
        return NextResponse.json({ error: 'Chỉ quản trị viên mới có quyền xóa hàng loạt.' }, { status: 403 });
      }
      const deleted = await prisma.user.deleteMany({
        where: { id: { in: ids }, role: 'student' },
      });
      return NextResponse.json({ ok: true, count: deleted.count });
    }

    return NextResponse.json({ error: 'Thao tác hàng loạt không hợp lệ.' }, { status: 400 });
  } catch (err) {
    console.error('Bulk student action error:', err);
    return NextResponse.json({ error: 'Lỗi thực hiện thao tác hàng loạt.' }, { status: 500 });
  }
}
