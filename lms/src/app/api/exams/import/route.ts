import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { SatParser } from '@/lib/sat/parser';
import { sanitizeHTML, textToHTML } from '@/lib/sat/sanitizer';
import { extractBase64Images } from '@/lib/sat/media';

interface IncomingV5Question {
  id?: string | number;
  type?: string;
  skill?: string;
  difficulty?: string;
  stimulus?: string;
  stem?: string;
  options?: { A?: string; B?: string; C?: string; D?: string };
  correct?: string;
  explPassage?: string;
  explAnswer?: string;
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(['admin', 'ta']);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const mode = body?.mode === 'text' ? 'text' : 'json';

    let title = String(body?.title || '').trim();
    let section: 'rw' | 'math' = body?.section === 'math' ? 'math' : 'rw';
    let timeLimitMin = Number(body?.timeLimit) || 32;
    let configObj: Record<string, unknown> = { title, section, timeLimit: timeLimitMin };
    let rawQuestions: IncomingV5Question[] = [];

    if (mode === 'text') {
      const sourceText = String(body?.source || '');
      const parsed = SatParser.parse(sourceText);
      if (!parsed.questions.length) {
        return NextResponse.json(
          { error: 'Không tìm thấy câu hỏi hợp lệ trong văn bản.', issues: parsed.issues },
          { status: 400 },
        );
      }
      title = title || 'Đề nhập từ văn bản';
      rawQuestions = parsed.questions.map((q) => ({
        id: q.id,
        type: q.type,
        stimulus: textToHTML(q.stimulus),
        stem: textToHTML(q.stem),
        options: {
          A: textToHTML(q.options.A),
          B: textToHTML(q.options.B),
          C: textToHTML(q.options.C),
          D: textToHTML(q.options.D),
        },
        correct: q.correct,
        explPassage: '',
        explAnswer: textToHTML(q.explAnswer),
      }));
    } else {
      const bank = body?.bank ?? body;
      if (Array.isArray(bank)) {
        rawQuestions = bank;
      } else if (bank && Array.isArray(bank.questions)) {
        rawQuestions = bank.questions;
        if (bank.config && typeof bank.config === 'object') {
          configObj = bank.config as Record<string, unknown>;
          title = title || String(bank.config.title || 'Đề SAT Import v5');
          section = bank.config.section === 'math' ? 'math' : 'rw';
          timeLimitMin = Math.min(180, Math.max(1, Number(bank.config.timeLimit) || 32));
        }
      } else {
        return NextResponse.json(
          { error: 'Định dạng JSON không hợp lệ. Cần chuẩn sat-bluebook-ducan v5 hoặc mảng questions[].' },
          { status: 400 },
        );
      }
    }

    if (!rawQuestions.length) {
      return NextResponse.json({ error: 'Danh sách câu hỏi rỗng.' }, { status: 400 });
    }
    if (rawQuestions.length > 1000) {
      return NextResponse.json({ error: 'Tối đa 1000 câu hỏi mỗi đề.' }, { status: 400 });
    }

    title = title || 'Đề SAT không tiêu đề';

    // Process media & sanitize HTML while preserving inline <svg>
    const processedQuestions = await Promise.all(
      rawQuestions.map(async (q, idx) => {
        const stimulusHtml = await extractBase64Images(sanitizeHTML(q.stimulus || ''));
        const stemHtml = await extractBase64Images(sanitizeHTML(q.stem || ''));
        const explPassageHtml = await extractBase64Images(sanitizeHTML(q.explPassage || ''));
        const explAnswerHtml = await extractBase64Images(sanitizeHTML(q.explAnswer || ''));
        const opts = q.options || {};
        const optionsNormalized = {
          A: await extractBase64Images(sanitizeHTML(opts.A || '')),
          B: await extractBase64Images(sanitizeHTML(opts.B || '')),
          C: await extractBase64Images(sanitizeHTML(opts.C || '')),
          D: await extractBase64Images(sanitizeHTML(opts.D || '')),
        };

        return {
          orderIndex: idx,
          externalId: q.id != null ? String(q.id).slice(0, 100) : `q-${idx + 1}`,
          type: q.type === 'spr' ? 'spr' : 'mcq',
          skill: String(q.skill || '').slice(0, 80),
          difficulty: ['easy', 'medium', 'hard'].includes(String(q.difficulty || ''))
            ? String(q.difficulty)
            : '',
          stimulusHtml,
          stemHtml,
          optionsJson: JSON.stringify(optionsNormalized),
          correctAnswer: String(q.correct || '').trim(),
          explPassageHtml,
          explAnswerHtml,
        };
      }),
    );

    const exam = await prisma.exam.create({
      data: {
        title,
        examType: body?.examType === 'topical' ? 'topical' : 'homework',
        section,
        enableDesmos: typeof body?.enableDesmos === 'boolean' ? body.enableDesmos : section === 'math',
        trackTabSwitch: Boolean(body?.trackTabSwitch),
        configJson: JSON.stringify({ ...configObj, title, section, timeLimit: timeLimitMin }),
        createdBy: auth.user.id,
        modules: {
          create: {
            section,
            moduleIndex: 1,
            difficultyTier: 'base',
            timeLimitMin,
            questions: {
              create: processedQuestions,
            },
          },
        },
      },
      include: {
        modules: {
          include: {
            _count: { select: { questions: true } },
          },
        },
      },
    });

    return NextResponse.json({ exam }, { status: 201 });
  } catch (err) {
    console.error('Import exam error:', err);
    return NextResponse.json({ error: 'Lỗi khi nhập đề thi.' }, { status: 500 });
  }
}
