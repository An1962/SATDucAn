import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import * as XLSX from 'xlsx';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

interface ImportRow {
  full_name?: string;
  email?: string;
  phone?: string;
  parent_phone?: string;
  parent_email?: string;
  class_code?: string;
}

function generateTempPassword(): string {
  return crypto.randomBytes(4).toString('hex'); // 8 chars
}

function csvEscape(val: string): string {
  const safe = /^[=+\-@]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin']);
  if (auth.error) return auth.error;

  try {
    let rows: ImportRow[] = [];
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: 'Vui lòng chọn file .csv hoặc .xlsx.' }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        return NextResponse.json({ error: 'File không có dữ liệu.' }, { status: 400 });
      }
      rows = XLSX.utils.sheet_to_json<ImportRow>(workbook.Sheets[firstSheet], { defval: '' });
    } else {
      const body = await req.json();
      rows = Array.isArray(body?.rows) ? body.rows : [];
    }

    if (!rows.length) {
      return NextResponse.json({ error: 'Danh sách học viên rỗng.' }, { status: 400 });
    }

    let created = 0;
    let updated = 0;
    const errors: Array<{ row: number; email: string; message: string }> = [];
    const credentials: Array<{
      email: string;
      fullName: string;
      tempPassword: string;
      classCode: string;
    }> = [];

    const classCache = new Map<string, string>();
    const existingClasses = await prisma.class.findMany({ select: { id: true, name: true } });
    for (const c of existingClasses) {
      classCache.set(c.name.trim().toLowerCase(), c.id);
    }

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i];
      const rowNum = i + 2; // 1-based + header row
      const fullName = String(raw.full_name || '').trim();
      const email = String(raw.email || '').trim().toLowerCase();
      const phone = String(raw.phone || '').trim() || null;
      const parentPhone = String(raw.parent_phone || '').trim() || null;
      const parentEmail = String(raw.parent_email || '').trim() || null;
      const classCode = String(raw.class_code || '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({ row: rowNum, email, message: 'Email không hợp lệ hoặc bị trống.' });
        continue;
      }

      let targetClassId: string | null = null;
      if (classCode) {
        const key = classCode.toLowerCase();
        if (classCache.has(key)) {
          targetClassId = classCache.get(key)!;
        } else {
          const newCls = await prisma.class.create({
            data: { name: classCode, courseLevel: 'Imported' },
          });
          classCache.set(key, newCls.id);
          targetClassId = newCls.id;
        }
      }

      const existingUser = await prisma.user.findUnique({ where: { email } });
      let userId: string;

      if (existingUser) {
        await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            fullName: existingUser.fullName || fullName || email,
            phone: existingUser.phone || phone,
            parentPhone: existingUser.parentPhone || parentPhone,
            parentEmail: existingUser.parentEmail || parentEmail,
          },
        });
        userId = existingUser.id;
        updated++;
      } else {
        if (!fullName) {
          errors.push({ row: rowNum, email, message: 'Thiếu full_name cho tài khoản mới.' });
          continue;
        }
        const tempPassword = generateTempPassword();
        const passwordHash = await bcrypt.hash(tempPassword, 10);
        const createdUser = await prisma.user.create({
          data: {
            email,
            fullName,
            passwordHash,
            role: 'student',
            phone,
            parentPhone,
            parentEmail,
          },
        });
        userId = createdUser.id;
        created++;
        credentials.push({ email, fullName, tempPassword, classCode });
      }

      if (targetClassId) {
        await prisma.classMember.upsert({
          where: { classId_userId: { classId: targetClassId, userId } },
          update: {},
          create: { classId: targetClassId, userId, memberRole: 'student' },
        });
      }
    }

    const csvHeader = 'email,full_name,temp_password,class_code';
    const csvRows = credentials.map((c) =>
      [c.email, c.fullName, c.tempPassword, c.classCode].map(csvEscape).join(','),
    );
    const credentialsCsv = '\uFEFF' + [csvHeader, ...csvRows].join('\n');

    return NextResponse.json({
      summary: {
        totalRows: rows.length,
        created,
        updated,
        errorCount: errors.length,
      },
      errors,
      credentials,
      credentialsCsv,
    });
  } catch (err) {
    console.error('Import students error:', err);
    return NextResponse.json({ error: 'Không thể xử lý file import học viên.' }, { status: 500 });
  }
}
