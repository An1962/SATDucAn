import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import {
  cloneQuestionToModule,
  reorderQuestionInModule,
  safeRemoveQuestion,
} from '../question-bank';

describe('Question Bank & Exam Editor helpers', () => {
  let userId = '';
  let srcExamId = '';
  let dstExamId = '';
  let srcModId = '';
  let dstModId = '';

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        email: `qb-test-${Date.now()}@example.com`,
        passwordHash: 'test-hash',
        fullName: 'QB Test User',
        role: 'admin',
      },
    });
    userId = user.id;

    const srcExam = await prisma.exam.create({
      data: {
        title: 'QB Source Exam',
        section: 'math',
        createdBy: userId,
        modules: {
          create: {
            section: 'math',
            moduleIndex: 1,
            questions: {
              create: [
                {
                  orderIndex: 0,
                  type: 'mcq',
                  skill: 'Algebra',
                  stemHtml: '<p>Source Q1: $x+1=2$</p>',
                  optionsJson: JSON.stringify({ A: '1', B: '2', C: '3', D: '4' }),
                  correctAnswer: 'A',
                },
                {
                  orderIndex: 1,
                  type: 'spr',
                  skill: 'Geometry',
                  stemHtml: '<p>Source Q2: Area?</p>',
                  correctAnswer: '10',
                },
              ],
            },
          },
        },
      },
      include: { modules: { include: { questions: true } } },
    });
    srcExamId = srcExam.id;
    srcModId = srcExam.modules[0].id;

    const dstExam = await prisma.exam.create({
      data: {
        title: 'QB Target Exam',
        section: 'math',
        createdBy: userId,
        modules: {
          create: {
            section: 'math',
            moduleIndex: 1,
          },
        },
      },
      include: { modules: true },
    });
    dstExamId = dstExam.id;
    dstModId = dstExam.modules[0].id;
  });

  afterAll(async () => {
    if (srcExamId) await prisma.exam.delete({ where: { id: srcExamId } }).catch(() => {});
    if (dstExamId) await prisma.exam.delete({ where: { id: dstExamId } }).catch(() => {});
    if (userId) await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  });

  it('clones question cleanly without mutating the source question', async () => {
    const srcQs = await prisma.question.findMany({
      where: { moduleId: srcModId, isArchived: false },
      orderBy: { orderIndex: 'asc' },
    });

    const cloned = await cloneQuestionToModule(prisma, srcQs[0].id, dstModId, 0);
    expect(cloned.sourceQuestionId).toBe(srcQs[0].id);
    expect(cloned.moduleId).toBe(dstModId);

    // Edit the cloned question and verify source remains untouched
    await prisma.question.update({
      where: { id: cloned.id },
      data: { stemHtml: '<p>Edited Clone</p>' },
    });

    const refreshedSrc = await prisma.question.findUnique({ where: { id: srcQs[0].id } });
    expect(refreshedSrc?.stemHtml).toBe('<p>Source Q1: $x+1=2$</p>');
  });

  it('reorders questions up and down with contiguous orderIndex', async () => {
    const srcQs = await prisma.question.findMany({
      where: { moduleId: srcModId, isArchived: false },
      orderBy: { orderIndex: 'asc' },
    });
    expect(srcQs.length).toBe(2);

    await reorderQuestionInModule(prisma, srcQs[1].id, 'up');
    const reordered = await prisma.question.findMany({
      where: { moduleId: srcModId, isArchived: false },
      orderBy: { orderIndex: 'asc' },
    });
    expect(reordered[0].id).toBe(srcQs[1].id);
    expect(reordered[0].orderIndex).toBe(0);
    expect(reordered[1].id).toBe(srcQs[0].id);
    expect(reordered[1].orderIndex).toBe(1);
  });

  it('hard-deletes unused questions and soft-archives questions with errorLogs', async () => {
    const dstQsBefore = await prisma.question.findMany({
      where: { moduleId: dstModId, isArchived: false },
      orderBy: { orderIndex: 'asc' },
    });
    const qToArchive = dstQsBefore[0];

    // Attach an ErrorLog to qToArchive to simulate student history
    await prisma.errorLog.create({
      data: {
        studentId: userId,
        questionId: qToArchive.id,
        userAnswer: 'B',
      },
    });

    const resArchive = await safeRemoveQuestion(prisma, qToArchive.id);
    expect(resArchive.action).toBe('archived');

    const checkArchived = await prisma.question.findUnique({ where: { id: qToArchive.id } });
    expect(checkArchived?.isArchived).toBe(true);
    expect(checkArchived?.orderIndex).toBe(-1);

    // Unused question should hard-delete
    const extra = await prisma.question.create({
      data: { moduleId: dstModId, orderIndex: 0, type: 'spr', stemHtml: '<p>Temp</p>', correctAnswer: '1' },
    });
    const resDelete = await safeRemoveQuestion(prisma, extra.id);
    expect(resDelete.action).toBe('deleted');
    const checkDeleted = await prisma.question.findUnique({ where: { id: extra.id } });
    expect(checkDeleted).toBeNull();
  });
});
