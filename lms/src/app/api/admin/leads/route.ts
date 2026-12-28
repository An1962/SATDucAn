import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const [leads, maxDevicesSetting, enforceSetting] = await Promise.all([
    prisma.user.findMany({
      where: { source: 'self_registered' },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        parentPhone: true,
        parentEmail: true,
        targetScore: true,
        createdAt: true,
        leadStatus: true,
        leadNote: true,
        attempts: {
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: {
            status: true,
            rawCorrect: true,
            rawTotal: true,
            totalScore: true,
            assignment: { select: { title: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.systemSetting.findUnique({ where: { key: 'max_devices' } }),
    prisma.systemSetting.findUnique({ where: { key: 'enforce_device_limit' } }),
  ]);

  return NextResponse.json({
    leads,
    inquiries: await prisma.leadInquiry.findMany({ orderBy: { createdAt: 'desc' } }),
    securitySettings: {
      maxDevices: Number(maxDevicesSetting?.value || 2),
      enforceDeviceLimit: enforceSetting?.value !== 'false',
    },
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  const body = await req.json();
  if (body?.action === 'follow') {
    const { status, note, source, id } = body;
    if (
      !['new', 'contacted', 'enrolled'].includes(status) ||
      typeof note !== 'string' ||
      note.length > 1500 ||
      typeof id !== 'string' ||
      !['landing_vi', 'landing_en', 'diagnostic'].includes(source)
    )
      return new Response(null, { status: 400 });
    const result =
      source === 'diagnostic'
        ? await prisma.user.updateMany({
            where: { id, source: 'self_registered' },
            data: { leadStatus: status, leadNote: note },
          })
        : await prisma.leadInquiry.updateMany({ where: { id, source }, data: { status, note } });
    return NextResponse.json({ ok: !!result.count }, { status: result.count ? 200 : 404 });
  }
  if (body?.action === 'update_security') {
    const maxDevices = Math.max(1, Math.min(10, Number(body?.maxDevices) || 2));
    const enforce = Boolean(body?.enforceDeviceLimit);

    await prisma.$transaction([
      prisma.systemSetting.upsert({
        where: { key: 'max_devices' },
        update: { value: String(maxDevices) },
        create: { key: 'max_devices', value: String(maxDevices) },
      }),
      prisma.systemSetting.upsert({
        where: { key: 'enforce_device_limit' },
        update: { value: enforce ? 'true' : 'false' },
        create: { key: 'enforce_device_limit', value: enforce ? 'true' : 'false' },
      }),
    ]);

    return NextResponse.json({ ok: true, maxDevices, enforceDeviceLimit: enforce });
  }

  return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
}
