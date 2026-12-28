import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import * as XLSX from 'xlsx';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';

import { contactWorkbook } from '@/lib/contact-workbook';
import {
  reconcileContactsSmart,
  enrichStudentsWithParents,
  parseContact,
  parseEmailList,
  cleanPhoneList,
  mergeUniqueValues,
  normalized,
  matchContact,
} from '@/lib/roster';
const key = 'contact-sheet';
async function config() {
  const row = await prisma.systemSetting.findUnique({ where: { key } });
  return row
    ? (JSON.parse(row.value) as { id: string; auto: boolean })
    : { id: process.env.STUDENT_SHEET_ID || '', auto: process.env.CONTACT_SYNC_ENABLED === '1' };
}
export async function GET() {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;
  const settings = await config();
  return NextResponse.json({
    ...settings,
    id: auth.user.role === 'admin' ? settings.id : undefined,
    connected: !!settings.id,
  });
}
function readRows(workbook: XLSX.WorkBook, parents: boolean, remote: boolean) {
  const name =
    workbook.SheetNames.find((name) => normalized(name).includes(parents ? 'phuhuynh' : 'hocsinh')) ||
    (!remote && workbook.SheetNames[0]);
  if (!name) throw Error('Missing worksheet');
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[name], { defval: '', raw: false });
}

function generateTempPassword(): string {
  return crypto.randomBytes(4).toString('hex'); // 8 chars
}

function csvEscape(val: string): string {
  const safe = /^[=+\-@]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const maxDuration = 240;
export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    let rows: Record<string, unknown>[] = [];
    let destination: string | null = null;
    const conflicts = new Set<number>();
    let parents = false,
      automatic = false,
      remote = false;
    if (req.headers.get('content-type')?.includes('multipart/form-data')) {
      const form = await req.formData(),
        file = form.get('file');
      if (!(file instanceof File) || file.size > 4194304)
        return NextResponse.json({ error: 'Chọn Excel/CSV dưới 4 MB.' }, { status: 400 });
      parents = form.get('parents') === 'true';
      rows = readRows(
        XLSX.read(await file.arrayBuffer(), { type: 'array', codepage: 65001 }),
        parents,
        false,
      );
    } else {
      const body = await req.json();
      parents = body.parents === true;
      if (body.save) {
        if (auth.user.role !== 'admin')
          return NextResponse.json({ error: 'Chỉ admin được cấu hình.' }, { status: 403 });
        const id = String(body.url || '').match(
          /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/,
        )?.[1];
        if (!id) return NextResponse.json({ error: 'Đường dẫn Google Sheet không hợp lệ.' }, { status: 400 });
        await contactWorkbook(id);
        const value = JSON.stringify({ id, auto: body.auto === true });
        await prisma.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
        return NextResponse.json({ ok: true });
      }
      if (body.sync) {
        remote = true;
        const settings = await config();
        automatic = body.sync === 'auto';
        if (automatic) {
          parents = true;
          const last = await prisma.systemSetting.findUnique({ where: { key: 'contacts-synced' } });
          if (!settings.auto || (last && Date.now() - last.updatedAt.getTime() < 3600000))
            return NextResponse.json({ skipped: true });
        }
        if (!settings.id)
          return NextResponse.json({ error: 'Admin cần liên kết Google Sheets trước.' }, { status: 400 });
        const sheets = await contactWorkbook(settings.id);
        const preferLatest = body.preferLatestParent !== false;
        if (!automatic && !parents && body.targetClass) {
          const group = await prisma.class.findFirst({
            where: { id: String(body.targetClass), status: 'active' },
          });
          if (!group) return NextResponse.json({ error: 'Lớp nhận không khả dụng.' }, { status: 400 });
          destination = group.id;
        }
        const reconciled = reconcileContactsSmart(sheets.students.rows, sheets.parents.rows, preferLatest);
        reconciled.pairs.forEach((p, i) => {
          if (p.conflict) conflicts.add(i);
        });
        if (body.sync === 'check') {
          const classes = [
            ...new Set(sheets.students.rows.map((r) => parseContact(r).class_code).filter(Boolean)),
          ];
          return NextResponse.json({
            tabs: [sheets.students.name, sheets.parents.name],
            conflicts: conflicts.size,
            identityConflicts: reconciled.identityConflicts,
            multiParentCount: reconciled.multiParentCount,
            studentRows: sheets.students.rows.length,
            parentRows: sheets.parents.rows.length,
            classes,
            auto: settings.auto,
          });
        }
        rows = parents
          ? reconciled.pairs.map((p) => p.row)
          : enrichStudentsWithParents(
              sheets.students.rows.filter(
                (row) => !body.className || parseContact(row).class_code === body.className,
              ),
              reconciled.pairs.filter((p) => !p.conflict).map((p) => p.row),
            );
      } else rows = Array.isArray(body.rows) ? body.rows : [];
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

    const people = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        role: true,
        phone: true,
        parentEmail: true,
        parentPhone: true,
        parentName: true,
      },
    });
    const classCache = new Map<string, string>();
    const existingClasses = await prisma.class.findMany({ select: { id: true, name: true } });
    for (const c of existingClasses) {
      classCache.set(c.name.trim().toLowerCase(), c.id);
    }

    const pendingUpdates: Array<{
      id: string;
      data: {
        phone: string | null;
        parentName: string | null;
        parentPhone: string | null;
        parentEmail: string | null;
      };
    }> = [];
    const pendingMemberships: Array<{ classId: string; userId: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const raw = parseContact(rows[i]);
      const {
        full_name: fullName,
        email,
        phone,
        parent_phone: parentPhone,
        parent_email: parentEmail,
        parent_name: parentName,
      } = raw;
      const classCode = parents || remote ? '' : raw.class_code;
      const rowNum = i + 2;
      const fail = (message: string) => errors.push({ row: rowNum, email, message });
      if (parents && conflicts.has(i)) {
        fail('Thông tin trùng hoặc xung đột giữa hai biểu mẫu. Cần đối chiếu.');
        continue;
      }
      const valid = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
      const validParentEmails = parentEmail ? parseEmailList(parentEmail) : [];
      if (
        (email && !valid(email)) ||
        (!parents && !email) ||
        (parentEmail && validParentEmails.length === 0)
      ) {
        fail('Kiểm tra email học sinh và phụ huynh.');
        continue;
      }
      let existingUser = matchContact(people, email, phone);
      if (existingUser === 'conflict' && parents) {
        if (phone) {
          const phoneHits = people.filter(
            (u) => u.role === 'student' && parseContact({ phone: u.phone }).phone === phone,
          );
          if (phoneHits.length === 1) {
            existingUser = phoneHits[0];
          }
        }
        if (existingUser === 'conflict' && email) {
          const emailHits = people.filter(
            (u) => u.role === 'student' && u.email.toLowerCase() === email,
          );
          const phoneTakenByOther =
            phone &&
            people.some(
              (u) =>
                u.email.toLowerCase() !== email && parseContact({ phone: u.phone }).phone === phone,
            );
          if (emailHits.length === 1 && !phoneTakenByOther) {
            existingUser = emailHits[0];
          }
        }
      }
      if (typeof existingUser === 'string') {
        fail('Email hoặc SĐT trùng nhiều hồ sơ hay mâu thuẫn. Cần kiểm tra thủ công.');
        continue;
      }
      if (parents && !existingUser) {
        fail('Chưa khớp được email/SĐT học sinh. Nhập học sinh trước.');
        continue;
      }
      if (parents && !parentName && !parentEmail && !parentPhone) {
        fail('Thiếu thông tin phụ huynh.');
        continue;
      }
      if (!existingUser && !fullName) {
        fail('Thiếu họ tên học sinh.');
        continue;
      }

      let targetClassId: string | null = destination;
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

      let userId: string;
      if (existingUser) {
        userId = existingUser.id;
        const mergedParentEmailsRaw = mergeUniqueValues(
          existingUser.parentEmail,
          validParentEmails.join(', '),
          true,
        );
        const allMergedEmails = parseEmailList(mergedParentEmailsRaw);
        const distinctMergedEmails = allMergedEmails.filter(
          (em) => em !== existingUser.email.toLowerCase(),
        );
        const finalParentEmail =
          (distinctMergedEmails.length > 0 ? distinctMergedEmails : allMergedEmails).join(', ') || null;

        const data = {
          phone: existingUser.phone || phone || null,
          parentName: mergeUniqueValues(existingUser.parentName, parentName, false),
          parentPhone: cleanPhoneList([existingUser.parentPhone, parentPhone].filter(Boolean).join(', ')),
          parentEmail: finalParentEmail,
        };
        if (Object.entries(data).some(([k, v]) => existingUser[k as keyof typeof existingUser] !== v)) {
          pendingUpdates.push({ id: userId, data });
          Object.assign(existingUser, data);
          updated++;
        }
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
            phone: phone || null,
            parentName: parentName || null,
            parentPhone: parentPhone || null,
            parentEmail: parentEmail || null,
          },
        });
        userId = createdUser.id;
        people.push(createdUser);
        created++;
        credentials.push({ email, fullName, tempPassword, classCode });
      }

      if (
        targetClassId &&
        !pendingMemberships.some((m) => m.userId === userId && m.classId === targetClassId)
      ) {
        pendingMemberships.push({ classId: targetClassId, userId });
      }
    }

    // Execute user updates & class memberships in parallel batches of 20 to avoid serverless timeouts
    const BATCH_SIZE = 20;
    for (let i = 0; i < pendingUpdates.length; i += BATCH_SIZE) {
      const slice = pendingUpdates.slice(i, i + BATCH_SIZE);
      await Promise.all(slice.map((u) => prisma.user.update({ where: { id: u.id }, data: u.data })));
    }
    for (let i = 0; i < pendingMemberships.length; i += BATCH_SIZE) {
      const slice = pendingMemberships.slice(i, i + BATCH_SIZE);
      await Promise.all(
        slice.map((m) =>
          prisma.classMember.upsert({
            where: { classId_userId: { classId: m.classId, userId: m.userId } },
            update: {},
            create: { classId: m.classId, userId: m.userId, memberRole: 'student' },
          }),
        ),
      );
    }

    if (automatic) {
      const key = 'contacts-synced',
        value = JSON.stringify({ updated, errors: errors.length });
      await prisma.systemSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
      return NextResponse.json({ updated, errorCount: errors.length });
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
    console.error('Import failed', err instanceof Error ? err.name : 'file');
    return NextResponse.json(
      {
        error:
          'Không đọc được dữ liệu. Kiểm tra quyền đọc, tên hai tab và các cột email, số điện thoại hoặc nhập Excel.',
      },
      { status: 500 },
    );
  }
}
