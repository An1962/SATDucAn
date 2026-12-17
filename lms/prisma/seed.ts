import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_ACCOUNTS = [
  {
    email: 'admin@satducan.vn',
    password: 'Admin@123',
    fullName: 'Thầy Đức An (Admin)',
    role: 'admin',
    phone: '0901000001',
    parentPhone: null,
    parentEmail: null,
  },
  {
    email: 'ta@satducan.vn',
    password: 'Ta@12345',
    fullName: 'Nguyễn Minh (Trợ giảng)',
    role: 'ta',
    phone: '0901000002',
    parentPhone: null,
    parentEmail: null,
  },
  {
    email: 'student@satducan.vn',
    password: 'Student@123',
    fullName: 'Trần Bảo An (Học sinh)',
    role: 'student',
    phone: '0900000003',
    parentPhone: '0900000099',
    parentEmail: 'parent.sample@example.com',
  },
];

async function main() {
  console.log('=== Seeding SAT Duc An LMS Database ===');

  const createdUsers: Record<string, { id: string; email: string; role: string }> = {};
  for (const acc of DEMO_ACCOUNTS) {
    const passwordHash = await bcrypt.hash(acc.password, 10);
    const user = await prisma.user.upsert({
      where: { email: acc.email },
      update: {
        passwordHash,
        fullName: acc.fullName,
        role: acc.role,
        phone: acc.phone,
        parentPhone: acc.parentPhone,
        parentEmail: acc.parentEmail,
      },
      create: {
        email: acc.email,
        passwordHash,
        fullName: acc.fullName,
        role: acc.role,
        phone: acc.phone,
        parentPhone: acc.parentPhone,
        parentEmail: acc.parentEmail,
      },
    });
    createdUsers[acc.role] = { id: user.id, email: user.email, role: user.role };
  }

  // 1 sample class
  let sampleClass = await prisma.class.findFirst({
    where: { name: 'SAT Target 1500+ (K27-A1)' },
  });
  if (!sampleClass) {
    sampleClass = await prisma.class.create({
      data: {
        name: 'SAT Target 1500+ (K27-A1)',
        courseLevel: 'Target 1500+',
        scheduleText: 'Thứ 3 & Thứ 6 (19:00 - 21:00)',
        status: 'active',
        members: {
          create: [
            { userId: createdUsers.ta.id, memberRole: 'ta' },
            { userId: createdUsers.student.id, memberRole: 'student' },
          ],
        },
      },
    });
  }

  // 1 sample SAT exam (MCQ + SPR with MathJax)
  let sampleExam = await prisma.exam.findFirst({
    where: { title: 'Đề Mẫu Digital SAT — Math & Linear Equations (v5)' },
  });

  if (!sampleExam) {
    sampleExam = await prisma.exam.create({
      data: {
        title: 'Đề Mẫu Digital SAT — Math & Linear Equations (v5)',
        examType: 'homework',
        section: 'math',
        configJson: JSON.stringify({
          title: 'Đề Mẫu Digital SAT — Math & Linear Equations (v5)',
          section: 'math',
          timeLimit: 20,
          logoUrl: '',
        }),
        createdBy: createdUsers.admin.id,
        modules: {
          create: {
            section: 'math',
            moduleIndex: 1,
            difficultyTier: 'base',
            timeLimitMin: 20,
            questions: {
              create: [
                {
                  orderIndex: 0,
                  externalId: 'seed-q1',
                  type: 'mcq',
                  skill: 'Linear equations in two variables',
                  difficulty: 'easy',
                  stimulusHtml:
                    '<p>Đường thẳng $d$ trong mặt phẳng tọa độ $Oxy$ có phương trình:</p><p>$$y = \\frac{3}{2}x - 4$$</p>',
                  stemHtml: '<p>Hệ số góc (slope) của đường thẳng song song với đường thẳng $d$ là bao nhiêu?</p>',
                  optionsJson: JSON.stringify({
                    A: '$-\\frac{2}{3}$',
                    B: '$\\frac{2}{3}$',
                    C: '$\\frac{3}{2}$',
                    D: '$-4$',
                  }),
                  correctAnswer: 'C',
                  explPassageHtml: '<p>Phương trình dạng slope-intercept có dạng $y = mx + b$.</p>',
                  explAnswerHtml:
                    '<p>Hai đường thẳng song song có cùng hệ số góc $m = \\frac{3}{2}$. Chọn <strong>C</strong>.</p>',
                },
                {
                  orderIndex: 1,
                  externalId: 'seed-q2',
                  type: 'mcq',
                  skill: 'Quadratic functions',
                  difficulty: 'medium',
                  stimulusHtml:
                    '<p>Cho hàm số bậc hai $f(x) = (x - 3)^2 - 16$.</p>',
                  stemHtml: '<p>Tổng các nghiệm thực của phương trình $f(x) = 0$ bằng bao nhiêu?</p>',
                  optionsJson: JSON.stringify({
                    A: '$-6$',
                    B: '$3$',
                    C: '$6$',
                    D: '$16$',
                  }),
                  correctAnswer: 'C',
                  explPassageHtml: '<p>Giải $(x - 3)^2 = 16 \\Rightarrow x - 3 = \\pm 4$.</p>',
                  explAnswerHtml:
                    '<p>Hai nghiệm là $x_1 = 7$ và $x_2 = -1$. Tổng $7 + (-1) = 6$. Chọn <strong>C</strong>.</p>',
                },
                {
                  orderIndex: 2,
                  externalId: 'seed-q3',
                  type: 'spr',
                  skill: 'Systems of linear equations',
                  difficulty: 'medium',
                  stimulusHtml:
                    '<p>Cho hệ phương trình:</p><p>$$\\begin{cases} 2x + 3y = 19 \\\\ 4x - 3y = 11 \\end{cases}$$</p>',
                  stemHtml: '<p>Tìm giá trị của $x$ (nhập số nguyên hoặc phân số).</p>',
                  optionsJson: JSON.stringify({ A: '', B: '', C: '', D: '' }),
                  correctAnswer: '5; 5.0',
                  explPassageHtml: '<p>Cộng vế theo vế hai phương trình để khử $y$.</p>',
                  explAnswerHtml: '<p>$6x = 30 \\Rightarrow x = 5$.</p>',
                },
                {
                  orderIndex: 3,
                  externalId: 'seed-q4',
                  type: 'spr',
                  skill: 'Ratios and proportions',
                  difficulty: 'hard',
                  stimulusHtml:
                    '<p>Một hình chữ nhật có chu vi bằng $42\\text{ cm}$ và tỷ lệ chiều dài trên chiều rộng là $\\frac{4}{3}$.</p>',
                  stemHtml: '<p>Tính diện tích hình chữ nhật đó theo đơn vị $\\text{cm}^2$ (hoặc nhập phân số tỷ lệ $\\frac{3}{4}$ nếu đề hỏi nghịch đảo, ở đây nhập diện tích).</p>',
                  optionsJson: JSON.stringify({ A: '', B: '', C: '', D: '' }),
                  correctAnswer: '108',
                  explPassageHtml: '<p>Nửa chu vi là $21 = 4k + 3k = 7k \\Rightarrow k = 3$.</p>',
                  explAnswerHtml:
                    '<p>Chiều dài $12\\text{ cm}$, chiều rộng $9\\text{ cm}$. Diện tích $= 12 \\times 9 = 108$.</p>',
                },
              ],
            },
          },
        },
      },
    });
  }

  // Sample assignments: 1 webtest + 1 manual_task
  const existingWebtest = await prisma.assignment.findFirst({
    where: { classId: sampleClass.id, title: 'BTVN Tuần 1 — Linear & Quadratic (Webtest)' },
  });
  if (!existingWebtest) {
    await prisma.assignment.create({
      data: {
        classId: sampleClass.id,
        examId: sampleExam.id,
        title: 'BTVN Tuần 1 — Linear & Quadratic (Webtest)',
        taskType: 'webtest',
        instructions: 'Hoàn thành bài làm trực tiếp trên giao diện Bluebook SAT.',
        dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        maxAttempts: 3,
        answerPolicy: 'immediate',
        createdBy: createdUsers.ta.id,
      },
    });
  }

  const existingManual = await prisma.assignment.findFirst({
    where: { classId: sampleClass.id, title: 'BTVN Tuần 1 — Vocab & Dịch bài đọc (Manual)' },
  });
  if (!existingManual) {
    await prisma.assignment.create({
      data: {
        classId: sampleClass.id,
        examId: null,
        title: 'BTVN Tuần 1 — Vocab & Dịch bài đọc (Manual)',
        taskType: 'manual_task',
        instructions: 'Học 40 từ vựng Unit 1 và nộp ghi chú hoàn thành để Trợ giảng chấm điểm.',
        dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        maxAttempts: 1,
        answerPolicy: 'immediate',
        createdBy: createdUsers.ta.id,
      },
    });
  }

  // Sample 2-module Adaptive SAT Exam
  let adaptiveExam = await prisma.exam.findFirst({
    where: { title: 'Thi Thử Adaptive Digital SAT — Math (2 Modules)' },
  });
  if (!adaptiveExam) {
    adaptiveExam = await prisma.exam.create({
      data: {
        title: 'Thi Thử Adaptive Digital SAT — Math (2 Modules)',
        examType: 'full_sat',
        section: 'math',
        configJson: JSON.stringify({
          title: 'Thi Thử Adaptive Digital SAT — Math (2 Modules)',
          section: 'math',
          timeLimit: 15,
        }),
        createdBy: createdUsers.admin.id,
        modules: {
          create: [
            {
              section: 'math',
              moduleIndex: 1,
              difficultyTier: 'base',
              timeLimitMin: 15,
              routingThreshold: 1,
              questions: {
                create: [
                  {
                    orderIndex: 0,
                    type: 'mcq',
                    skill: 'Linear equations',
                    difficulty: 'easy',
                    stimulusHtml: '<p>Module 1 — Câu 1:</p>',
                    stemHtml: '<p>Nếu $2x - 4 = 10$, giá trị của $x$ là bao nhiêu?</p>',
                    optionsJson: JSON.stringify({ A: '$3$', B: '$5$', C: '$7$', D: '$14$' }),
                    correctAnswer: 'C',
                    explAnswerHtml: '<p>$2x = 14 \\Rightarrow x = 7$.</p>',
                  },
                  {
                    orderIndex: 1,
                    type: 'spr',
                    skill: 'Percentages',
                    difficulty: 'medium',
                    stimulusHtml: '<p>Module 1 — Câu 2:</p>',
                    stemHtml: '<p>$25\\%$ của $80$ bằng bao nhiêu?</p>',
                    optionsJson: JSON.stringify({ A: '', B: '', C: '', D: '' }),
                    correctAnswer: '20',
                    explAnswerHtml: '<p>$0.25 \\times 80 = 20$.</p>',
                  },
                ],
              },
            },
            {
              section: 'math',
              moduleIndex: 2,
              difficultyTier: 'hard',
              timeLimitMin: 15,
              questions: {
                create: [
                  {
                    orderIndex: 0,
                    type: 'mcq',
                    skill: 'Quadratic functions',
                    difficulty: 'hard',
                    stimulusHtml: '<p>Module 2 (HARD) — Câu 1:</p>',
                    stemHtml: '<p>Đỉnh của parabol $y = 2(x - 4)^2 + 5$ có tọa độ là gì?</p>',
                    optionsJson: JSON.stringify({
                      A: '$(4, 5)$',
                      B: '$(-4, 5)$',
                      C: '$(2, 5)$',
                      D: '$(4, -5)$',
                    }),
                    correctAnswer: 'A',
                    explAnswerHtml: '<p>Dạng chuẩn $y = a(x-h)^2 + k$ có đỉnh $(h, k) = (4, 5)$.</p>',
                  },
                ],
              },
            },
            {
              section: 'math',
              moduleIndex: 2,
              difficultyTier: 'easy',
              timeLimitMin: 15,
              questions: {
                create: [
                  {
                    orderIndex: 0,
                    type: 'mcq',
                    skill: 'Linear equations',
                    difficulty: 'easy',
                    stimulusHtml: '<p>Module 2 (EASY) — Câu 1:</p>',
                    stemHtml: '<p>Giá trị của $3 + 4 \\times 2$ bằng bao nhiêu?</p>',
                    optionsJson: JSON.stringify({ A: '$14$', B: '$11$', C: '$10$', D: '$9$' }),
                    correctAnswer: 'B',
                    explAnswerHtml: '<p>Nhân trước cộng sau: $3 + 8 = 11$.</p>',
                  },
                ],
              },
            },
          ],
        },
      },
    });

    await prisma.assignment.create({
      data: {
        classId: sampleClass.id,
        examId: adaptiveExam.id,
        title: 'Thi Thử Adaptive Digital SAT — Math (2 Modules)',
        taskType: 'webtest',
        instructions: 'Hoàn thành Module 1 để hệ thống tự động định tuyến sang Module 2 (Easy/Hard) và quy đổi điểm 200–800.',
        dueAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        maxAttempts: 3,
        answerPolicy: 'immediate',
        createdBy: createdUsers.ta.id,
      },
    });
  }

  // Phase 4A sample manual_task items (Dịch Buổi 1 & Vocabulary Buổi 1)
  for (const manualTitle of ['Dịch Buổi 1', 'Vocabulary Buổi 1']) {
    const exists = await prisma.assignment.findFirst({
      where: { classId: sampleClass.id, title: manualTitle },
    });
    if (!exists) {
      await prisma.assignment.create({
        data: {
          classId: sampleClass.id,
          examId: null,
          title: manualTitle,
          taskType: 'manual_task',
          autoFullScoreOnSubmit: true,
          instructions: `Hoàn thành ${manualTitle} (nộp bài tự động ghi nhận 10/10).`,
          dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          maxAttempts: 1,
          answerPolicy: 'immediate',
          createdBy: createdUsers.ta.id,
        },
      });
    }
  }

  // Phase 4B: Zero-Day Diagnostic Assignment (for /diagnostic funnel)
  let diagAssignment = await prisma.assignment.findFirst({
    where: { title: 'Zero-Day Diagnostic — Đánh giá đầu vào SAT' },
  });
  if (!diagAssignment) {
    diagAssignment = await prisma.assignment.create({
      data: {
        classId: sampleClass.id,
        examId: sampleExam.id,
        title: 'Zero-Day Diagnostic — Đánh giá đầu vào SAT',
        taskType: 'webtest',
        instructions: 'Bài kiểm tra năng lực đầu vào dành cho học viên mới.',
        maxAttempts: 5,
        answerPolicy: 'immediate',
        createdBy: createdUsers.admin.id,
      },
    });
  }

  // Phase 4B: 2 Fictional Instructor Profiles
  let inst1 = await prisma.instructorProfile.findFirst({
    where: { fullName: 'ThS. Nguyễn Minh Khôi' },
  });
  if (!inst1) {
    inst1 = await prisma.instructorProfile.create({
      data: {
        fullName: 'ThS. Nguyễn Minh Khôi',
        roleBadge: '1600/1600 SAT · Lead Math',
        shortBio: 'Thủ khoa Digital SAT 1600/1600, tác giả bộ đề chuyên sâu SAT Math.',
      },
    });
  }
  let inst2 = await prisma.instructorProfile.findFirst({
    where: { fullName: 'Cô Lê Hoàng Anh' },
  });
  if (!inst2) {
    inst2 = await prisma.instructorProfile.create({
      data: {
        fullName: 'Cô Lê Hoàng Anh',
        roleBadge: '1580 SAT · 8.5 IELTS',
        shortBio: 'Chuyên gia giảng dạy Reading & Writing với hơn 5 năm luyện thi SAT.',
      },
    });
  }

  // Phase 4B: Full 5-Tab Course
  const existingCourse = await prisma.course.findUnique({
    where: { slug: 'sat-mastery-1500' },
  });
  if (!existingCourse) {
    const manualHw = await prisma.assignment.findFirst({
      where: { classId: sampleClass.id, title: 'Dịch Buổi 1' },
    });
    const course = await prisma.course.create({
      data: {
        title: 'SAT Mastery 1500+ — Lộ Trình Toàn Diện',
        slug: 'sat-mastery-1500',
        description: 'Khóa học chuẩn cấu trúc 5 phân khu: Diagnostic, Lộ trình, Kiểm tra định kỳ, Chuyên đề và BTVN.',
        isFree: true,
        status: 'published',
        instructors: {
          create: [
            { instructorId: inst1.id, orderIndex: 0 },
            { instructorId: inst2.id, orderIndex: 1 },
          ],
        },
        activationCodes: {
          create: {
            code: 'SAT-DEMO-2027',
            maxUses: 100,
          },
        },
        sections: {
          create: [
            {
              title: 'Kiểm tra đầu vào (Zero-Day)',
              categoryTab: 'diagnostic',
              orderIndex: 0,
              lessons: {
                create: {
                  title: 'Bài Test Chẩn đoán Năng lực SAT',
                  lessonType: 'webtest_exam',
                  assignmentId: diagAssignment.id,
                },
              },
            },
            {
              title: 'Lộ trình & Tài liệu nền tảng',
              categoryTab: 'roadmap_docs',
              orderIndex: 1,
              lessons: {
                create: [
                  {
                    title: 'Video định hướng phương pháp học SAT 1500+',
                    lessonType: 'video_embed',
                    contentUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
                  },
                  {
                    title: 'Sổ tay công thức SAT Math (PDF có Watermark)',
                    lessonType: 'document_pdf',
                    contentUrl: 'sat-math-handbook-v1.pdf',
                  },
                ],
              },
            },
            {
              title: 'Đề kiểm tra định kỳ hàng tháng',
              categoryTab: 'periodic_tests',
              orderIndex: 2,
              lessons: {
                create: {
                  title: 'Đề Thi Thử Định Kỳ Tháng 1',
                  lessonType: 'webtest_exam',
                  assignmentId: diagAssignment.id,
                },
              },
            },
            {
              title: 'Luyện tập theo chuyên đề',
              categoryTab: 'topical_practice',
              orderIndex: 3,
              lessons: {
                create: {
                  title: 'Chuyên đề Linear & Quadratic Equations',
                  lessonType: 'webtest_exam',
                  assignmentId: diagAssignment.id,
                },
              },
            },
            {
              title: 'BTVN Dịch & Vocabulary',
              categoryTab: 'homework_manual',
              orderIndex: 4,
              lessons: {
                create: {
                  title: 'Nộp bài Dịch Buổi 1 (Tự động 10đ)',
                  lessonType: 'manual_submission',
                  assignmentId: manualHw?.id || null,
                },
              },
            },
          ],
        },
      },
    });

    await prisma.enrollment.upsert({
      where: { userId_courseId: { userId: createdUsers.student.id, courseId: course.id } },
      update: {},
      create: {
        userId: createdUsers.student.id,
        courseId: course.id,
        source: 'admin_created',
      },
    });
  }

  console.log('\n--- TÀI KHOẢN TEST MẪU ---');
  for (const acc of DEMO_ACCOUNTS) {
    console.log(`[${acc.role.toUpperCase()}] Email: ${acc.email} | Password: ${acc.password}`);
  }
  console.log('--------------------------');
  console.log(`Lớp học mẫu: ${sampleClass.name}`);
  console.log(`Đề SAT mẫu:  ${sampleExam.title}`);
  console.log('Seed hoàn tất!\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
