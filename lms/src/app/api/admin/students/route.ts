import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { cleanPhone } from '@/lib/roster';

export async function GET(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const tab = req.nextUrl.searchParams.get('tab') || 'all';
  const q = (req.nextUrl.searchParams.get('q') || '').trim();

  const whereClause: Record<string, unknown> = { role: 'student' };
  if (tab === 'self_registered') {
    whereClause.source = 'self_registered';
  } else if (tab === 'admin_created') {
    whereClause.source = { in: ['admin_created', 'imported'] };
  } else if (tab === 'locked') {
    whereClause.isLocked = true;
  }

  if (q) {
    const compactPhone = cleanPhone(q);
    whereClause.OR = [
      { fullName: { contains: q } },
      { email: { contains: q } },
      { phone: { contains: compactPhone || q } },
      { parentPhone: { contains: compactPhone || q } },
    ];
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
