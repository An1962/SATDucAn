import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import {
  createDeviceSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body?.fullName || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const phone = String(body?.phone || '').trim();
    const parentPhone = String(body?.parentPhone || '').trim() || null;
    const parentEmail = String(body?.parentEmail || '').trim() || null;
    const targetScore = body?.targetScore ? Number(body.targetScore) : 1500;

    if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Vui lòng nhập đầy đủ Họ tên và Email hợp lệ.' }, { status: 400 });
    }

    // Find Zero-Day Diagnostic assignment & course
    const diagAssignment = await prisma.assignment.findFirst({
      where: { title: { contains: 'Zero-Day Diagnostic' } },
      include: {
        exam: {
          include: {
            modules: {
              include: { questions: { where: { isArchived: false }, orderBy: { orderIndex: 'asc' } } },
              orderBy: { moduleIndex: 'asc' },
            },
          },
        },
      },
    });

    if (!diagAssignment || !diagAssignment.exam) {
      return NextResponse.json(
        { error: 'Hệ thống chưa khởi tạo đề Zero-Day Diagnostic.' },
        { status: 404 },
      );
    }

    let user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      const tempPass = crypto.randomBytes(6).toString('hex');
      const passwordHash = await bcrypt.hash(tempPass, 10);
      user = await prisma.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          role: 'student',
          source: 'self_registered',
          targetScore,
          phone: phone || null,
          parentPhone,
          parentEmail,
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          fullName: user.fullName || fullName,
          phone: phone || user.phone,
          parentPhone: parentPhone || user.parentPhone,
          parentEmail: parentEmail || user.parentEmail,
          targetScore: targetScore || user.targetScore,
        },
      });
    }

    // Enroll in diagnostic class
    await prisma.classMember.upsert({
      where: { classId_userId: { classId: diagAssignment.classId, userId: user.id } },
      update: {},
      create: { classId: diagAssignment.classId, userId: user.id, memberRole: 'student' },
    });

    // Enroll in free diagnostic course if exists
    const freeCourse = await prisma.course.findFirst({ where: { isFree: true } });
    if (freeCourse) {
      await prisma.enrollment.upsert({
        where: { userId_courseId: { userId: user.id, courseId: freeCourse.id } },
        update: {},
        create: { userId: user.id, courseId: freeCourse.id, source: 'self_registered' },
      });
    }

    // Sign session & record device
    const sessionUser = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: 'student' as const,
    };
    const { token, jti } = await signSessionToken(sessionUser);
    await createDeviceSession({
      userId: user.id,
      tokenId: jti,
      deviceInfo: req.headers.get('user-agent') || 'Diagnostic Browser',
      ipAddress: req.headers.get('x-forwarded-for') || null,
    });

    // Create or resume attempt
    const firstMod = diagAssignment.exam.modules[0];
    const timeLimitSec = (firstMod?.timeLimitMin || 20) * 60;
    const attempt = await prisma.attempt.create({
      data: {
        assignmentId: diagAssignment.id,
        studentId: user.id,
        taskType: 'webtest',
        status: 'in_progress',
        rawTotal: firstMod?.questions.length || 0,
        stateJson: JSON.stringify({
          currentQIndex: 0,
          timeLeft: timeLimitSec,
          userAnswers: {},
          userAnnotations: {},
          eliminatedOptions: {},
          markedQuestions: [],
        }),
      },
    });

    const runnerPayload = {
      attemptId: attempt.id,
      assignmentId: diagAssignment.id,
      answerPolicy: diagAssignment.answerPolicy,
      mode: 'exam' as const,
      moduleIndex: 1,
      hasNextModule: diagAssignment.exam.modules.some((m) => m.moduleIndex === 2),
      config: {
        title: diagAssignment.title,
        section: firstMod?.section || 'math',
        timeLimit: firstMod?.timeLimitMin || 20,
        logoUrl: '',
      },
      questions: (firstMod?.questions || []).map((q) => ({
        id: q.id,
        type: q.type,
        skill: q.skill,
        difficulty: q.difficulty,
        stimulus: q.stimulusHtml,
        stem: q.stemHtml,
        options: JSON.parse(q.optionsJson || '{}'),
        correct: '',
        explPassage: '',
        explAnswer: '',
      })),
      savedAttempt: JSON.parse(attempt.stateJson),
    };

    const res = NextResponse.json({
      assignmentId: diagAssignment.id,
      attemptId: attempt.id,
      watermarkText: `${user.fullName} - ${user.email}`,
      runnerPayload,
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error('Diagnostic funnel error:', err);
    return NextResponse.json({ error: 'Không thể khởi tạo bài test đầu vào.' }, { status: 500 });
  }
}
