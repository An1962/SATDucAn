import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { assertStudentAccess } from '@/lib/staff-scope';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const denied = await assertStudentAccess(auth.user, id);
  if (denied) return denied;
  const [payments, notes] = await Promise.all([
    prisma.tuitionPayment.findMany({
      where: { studentId: id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.careNote.findMany({
      where: { studentId: id },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const totalPaidVnd = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.amountVnd, 0);

  return NextResponse.json({ payments, notes, totalPaidVnd });
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const denied = await assertStudentAccess(auth.user, id);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const kind = String(body?.kind || '');

  if (kind === 'payment') {
    const periodLabel = String(body?.periodLabel || '').trim();
    const amountVnd = Math.max(0, Math.round(Number(body?.amountVnd) || 0));
    const status = ['paid', 'partial', 'pending'].includes(body?.status) ? String(body.status) : 'paid';
    const note = String(body?.note || '').trim().slice(0, 500);

    if (!periodLabel) {
      return NextResponse.json({ error: 'Vui lòng nhập tên đợt học phí.' }, { status: 400 });
    }

    const payment = await prisma.tuitionPayment.create({
      data: {
        studentId: id,
        periodLabel,
        amountVnd,
        status,
        paidAt: status === 'paid' ? new Date() : null,
        dueAt: body?.dueAt ? new Date(String(body.dueAt)) : null,
        note,
        createdBy: auth.user.id,
      },
    });

    if (status === 'paid') {
      await prisma.classMember.updateMany({
        where: { userId: id, memberRole: 'student' },
        data: { tuitionPaid: true },
      });
    }

    return NextResponse.json({ payment }, { status: 201 });
  }

  if (kind === 'note') {
    const channel = ['zalo', 'phone', 'email', 'meeting', 'other'].includes(body?.channel)
      ? String(body.channel)
      : 'zalo';
    const content = String(body?.content || '').trim().slice(0, 2000);
    if (!content) {
      return NextResponse.json({ error: 'Vui lòng nhập nội dung trao đổi.' }, { status: 400 });
    }

    const note = await prisma.careNote.create({
      data: {
        studentId: id,
        channel,
        content,
        createdBy: auth.user.id,
        createdByName: auth.user.fullName,
      },
    });

    return NextResponse.json({ note }, { status: 201 });
  }

  return NextResponse.json({ error: 'Loại dữ liệu không hợp lệ.' }, { status: 400 });
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const denied = await assertStudentAccess(auth.user, id);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  const paymentId = String(body?.paymentId || '').trim();
  const status = ['paid', 'partial', 'pending'].includes(body?.status) ? String(body.status) : '';

  if (!paymentId || !status) {
    return NextResponse.json({ error: 'Thiếu thông tin cập nhật.' }, { status: 400 });
  }

  await prisma.tuitionPayment.updateMany({
    where: { id: paymentId, studentId: id },
    data: { status, paidAt: status === 'paid' ? new Date() : null },
  });

  if (status === 'paid') {
    await prisma.classMember.updateMany({
      where: { userId: id, memberRole: 'student' },
      data: { tuitionPaid: true },
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const denied = await assertStudentAccess(auth.user, id);
  if (denied) return denied;
  const kind = req.nextUrl.searchParams.get('kind');
  const itemId = req.nextUrl.searchParams.get('itemId')?.trim();

  if (!itemId) {
    return NextResponse.json({ error: 'Thiếu mã bản ghi.' }, { status: 400 });
  }

  if (kind === 'payment') {
    await prisma.tuitionPayment.deleteMany({ where: { id: itemId, studentId: id } });
    return NextResponse.json({ ok: true });
  }
  if (kind === 'note') {
    await prisma.careNote.deleteMany({ where: { id: itemId, studentId: id } });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Loại bản ghi không hợp lệ.' }, { status: 400 });
}
