import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { assertClassAccess, assertStudentAccess, getTaAssignedClassIds } from '@/lib/staff-scope';

describe('TA class-level scoping (staff-scope)', () => {
  let taId = '';
  let adminId = '';
  let studentInClassId = '';
  let studentOutsideId = '';
  let assignedClassId = '';
  let unassignedClassId = '';

  beforeAll(async () => {
    const stamp = Date.now();
    const [admin, ta, s1, s2, c1, c2] = await Promise.all([
      prisma.user.create({
        data: {
          email: `scope-admin-${stamp}@example.invalid`,
          fullName: 'Scope Admin',
          passwordHash: 'x',
          role: 'admin',
        },
      }),
      prisma.user.create({
        data: {
          email: `scope-ta-${stamp}@example.invalid`,
          fullName: 'Scope TA',
          passwordHash: 'x',
          role: 'ta',
        },
      }),
      prisma.user.create({
        data: {
          email: `scope-s1-${stamp}@example.invalid`,
          fullName: 'Student Inside',
          passwordHash: 'x',
          role: 'student',
        },
      }),
      prisma.user.create({
        data: {
          email: `scope-s2-${stamp}@example.invalid`,
          fullName: 'Student Outside',
          passwordHash: 'x',
          role: 'student',
        },
      }),
      prisma.class.create({ data: { name: `Assigned Class ${stamp}`, courseLevel: 'Core' } }),
      prisma.class.create({ data: { name: `Unassigned Class ${stamp}`, courseLevel: 'Core' } }),
    ]);

    adminId = admin.id;
    taId = ta.id;
    studentInClassId = s1.id;
    studentOutsideId = s2.id;
    assignedClassId = c1.id;
    unassignedClassId = c2.id;

    await prisma.classMember.createMany({
      data: [
        { classId: assignedClassId, userId: taId, memberRole: 'ta' },
        { classId: assignedClassId, userId: studentInClassId, memberRole: 'student' },
        { classId: unassignedClassId, userId: studentOutsideId, memberRole: 'student' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.class.deleteMany({ where: { id: { in: [assignedClassId, unassignedClassId] } } });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, taId, studentInClassId, studentOutsideId] } },
    });
  });

  it('returns only classes assigned to the TA', async () => {
    const ids = await getTaAssignedClassIds(taId);
    expect(ids).toEqual([assignedClassId]);
  });

  it('allows Admin full class access, allows TA on assigned class, and blocks TA on unassigned class (403)', async () => {
    expect(await assertClassAccess({ id: adminId, role: 'admin' }, unassignedClassId)).toBeNull();
    expect(await assertClassAccess({ id: taId, role: 'ta' }, assignedClassId)).toBeNull();

    const denied = await assertClassAccess({ id: taId, role: 'ta' }, unassignedClassId);
    expect(denied).not.toBeNull();
    expect(denied?.status).toBe(403);
  });

  it('allows TA to access students in assigned classes and blocks students outside assigned classes', async () => {
    expect(await assertStudentAccess({ id: taId, role: 'ta' }, studentInClassId)).toBeNull();
    const denied = await assertStudentAccess({ id: taId, role: 'ta' }, studentOutsideId);
    expect(denied?.status).toBe(403);
  });
});
