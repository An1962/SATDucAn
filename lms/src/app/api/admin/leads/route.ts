import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  const [leads, maxDevicesSetting, enforceSetting] = await Promise.all([
    prisma.user.findMany({
      where: { source: 'self_registered' },
      include: {
        attempts: {
          orderBy: { startedAt: 'desc' },
          take: 1,
          include: { assignment: { select: { title: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.systemSetting.findUnique({ where: { key: 'max_devices' } }),
    prisma.systemSetting.findUnique({ where: { key: 'enforce_device_limit' } }),
  ]);

  return NextResponse.json({
    leads,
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
