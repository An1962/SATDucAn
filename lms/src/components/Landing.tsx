'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LANDING_CONTENT, type LandingLang } from '@/data/content';
import {
  HALL_OF_FAME_STUDENTS,
  VI_SCHOOL_STATS,
  VI_TRACK_BREAKDOWN,
} from '@/data/students';

interface LegacyBlock {
  title: string;
  body: string;
}

const DEFAULT_ADMIN_BLOCKS: LegacyBlock[] = [
  {
    title: 'Bắt đầu từ bài thi đầu vào',
    body: 'Làm bài thử trên giao diện SAT để xác định kỹ năng cần cải thiện.',
  },
  {
    title: 'Luyện theo từng kỹ năng',
    body: 'Ôn Reading & Writing và Math theo lộ trình của lớp hoặc tự chọn đề trong thư viện.',
  },
  {
    title: 'Học từ câu sai',
    body: 'Xem lại lời giải, đánh dấu câu khó và luyện lại theo lịch cá nhân.',
  },
];

const LANG_STORAGE_KEY = 'sat_landing_lang';
const INITIAL_VISIBLE_STUDENTS = 12;

function resolveInitialLang(): LandingLang {
  if (typeof window === 'undefined') return 'vi';
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get('lang')?.toLowerCase();
  if (urlLang === 'en' || urlLang === 'vi') return urlLang;
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    // ignore storage errors
  }
  return 'vi';
}

export function Landing({
  initial,
  edit = false,
}: {
  initial: LegacyBlock[];
  edit?: boolean;
}) {
  const [lang, setLang] = useState<LandingLang>('vi');
  const [scoreFilter, setScoreFilter] = useState<'all' | 1600 | 1590>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllStudents, setShowAllStudents] = useState(false);

  // Registration form state
  const [formState, setFormState] = useState({
    name: '',
    contact: '',
    schoolOrScore: '',
    targetOrDate: '',
    timezone: '',
    consent: false,
  });
  const [formError, setFormError] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);

  // Admin drag-and-drop editor state (preserved for /admin/landing)
  const [adminItems, setAdminItems] = useState<LegacyBlock[]>(
    initial.length ? initial : DEFAULT_ADMIN_BLOCKS,
  );
  const [dragIdx, setDragIdx] = useState(-1);
  const [adminMsg, setAdminMsg] = useState('');

  // Initialize language from URL param > localStorage > default 'vi'
  useEffect(() => {
    const resolved = resolveInitialLang();
    setLang(resolved);
  }, []);

  // Sync document metadata, html lang, localStorage
  useEffect(() => {
    const copy = LANDING_CONTENT[lang];
    document.documentElement.lang = lang;
    document.title = copy.meta.title;
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', copy.meta.description);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  function switchLang(next: LandingLang) {
    setLang(next);
    setFormError('');
    setFormSubmitted(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    }
  }

  function moveAdminBlock(from: number, to: number) {
    if (Math.min(from, to) < 0 || to >= adminItems.length) return;
    const next = adminItems.slice();
    next.splice(to, 0, next.splice(from, 1)[0]);
    setAdminItems(next);
    setDragIdx(-1);
  }

  const copy = LANDING_CONTENT[lang];

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return HALL_OF_FAME_STUDENTS.filter((s) => {
      if (scoreFilter !== 'all' && s.score !== scoreFilter) return false;
      if (!q) return true;
      const haystack = `${s.name} ${s.cohort} ${s.viDetail} ${s.enDetail} ${s.enGradeLabel} ${s.score}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [scoreFilter, searchQuery]);

  const visibleStudents =
    showAllStudents || searchQuery.trim().length > 0
      ? filteredStudents
      : filteredStudents.slice(0, INITIAL_VISIBLE_STUDENTS);

  function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!formState.name.trim() || !formState.contact.trim()) {
      setFormError(copy.register.validationError);
      return;
    }
    if (lang === 'en' && !formState.consent) {
      setFormError(copy.register.enFields.consentError);
      return;
    }
    setFormSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0B1F3A] selection:bg-[#C89B3C]/20 selection:text-[#0B1F3A]">
      {/* Sticky Academic Editorial Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <a href="#top" className="min-w-0">
            <div className="truncate text-sm font-black tracking-[0.12em] text-[#0B1F3A] sm:text-base">
              {copy.nav.brand}
            </div>
            <div className="hidden truncate text-[11px] font-medium text-slate-500 sm:block">
              {copy.nav.brandSub}
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex">
            <a href="#proof" className="transition hover:text-[#0B1F3A]">
              {copy.nav.links.proof}
            </a>
            <a href="#hall-of-fame" className="transition hover:text-[#0B1F3A]">
              {copy.nav.links.hallOfFame}
            </a>
            <a href="#unlock-sat-1600" className="transition hover:text-[#0B1F3A]">
              {copy.nav.links.book}
            </a>
            <a href="#ecosystem" className="transition hover:text-[#0B1F3A]">
              {copy.nav.links.ecosystem}
            </a>
            <a href="#programs" className="transition hover:text-[#0B1F3A]">
              {copy.nav.links.programs}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {/* Language Switcher (Desktop & Mobile) */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100/90 p-0.5 text-xs font-bold"
            >
              <button
                type="button"
                onClick={() => switchLang('vi')}
                aria-pressed={lang === 'vi'}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === 'vi'
                    ? 'bg-[#0B1F3A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => switchLang('en')}
                aria-pressed={lang === 'en'}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === 'en'
                    ? 'bg-[#0B1F3A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/login"
              className="rounded-lg border border-[#0B1F3A]/20 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] transition hover:border-[#0B1F3A] hover:bg-slate-50 sm:px-4 sm:py-2 sm:text-sm"
            >
              {copy.nav.login}
            </Link>
          </div>
        </div>
      </header>

      {/* Admin Drag-and-Drop Editor Panel (only visible on /admin/landing) */}
      {edit && (
        <section className="border-b border-amber-200 bg-amber-50/70">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0B1F3A]">
                  Chế độ chỉnh sửa ghi chú trang chủ (Admin)
                </h2>
                <p className="text-xs text-slate-600">
                  Kéo thả các khối để đổi thứ tự và lưu vào hệ thống. Giao diện Landing Page song ngữ VI/EN hiển thị ngay bên dưới.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={() => setAdminItems([...adminItems, { title: 'Mục mới', body: '' }])}
                >
                  + Thêm khối
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-[#0B1F3A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#004488]"
                  onClick={async () => {
                    const r = await fetch('/api/admin/landing', {
                      method: 'POST',
                      body: JSON.stringify({ items: adminItems }),
                    });
                    setAdminMsg(
                      r.ok ? 'Đã cập nhật trang chủ.' : 'Kiểm tra tiêu đề và nội dung từng khối.',
                    );
                  }}
                >
                  Lưu trang chủ
                </button>
                {adminMsg && <span className="text-xs font-semibold text-emerald-700">{adminMsg}</span>}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {adminItems.map((b, i) => (
                <article
                  key={i}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5"
                  draggable
                  onDragStart={() => setDragIdx(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => moveAdminBlock(dragIdx, i)}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#004488]">
                    <span>0{i + 1}</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className="rounded border border-slate-200 px-2 py-0.5 hover:bg-slate-50"
                        onClick={() => moveAdminBlock(i, i - 1)}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="rounded border border-slate-200 px-2 py-0.5 hover:bg-slate-50"
                        onClick={() => moveAdminBlock(i, i + 1)}
                      >
                        →
                      </button>
                      <button
                        type="button"
                        disabled={adminItems.length < 2}
                        className="rounded border border-rose-200 px-2 py-0.5 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                        onClick={() => setAdminItems(adminItems.filter((_, j) => j !== i))}
                      >
                        Gỡ
                      </button>
                    </div>
                  </div>
                  <input
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold"
                    value={b.title}
                    onChange={(e) =>
                      setAdminItems(
                        adminItems.map((v, j) => (i === j ? { ...v, title: e.target.value } : v)),
                      )
                    }
                  />
                  <textarea
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
                    rows={3}
                    value={b.body}
                    onChange={(e) =>
                      setAdminItems(
                        adminItems.map((v, j) => (i === j ? { ...v, body: e.target.value } : v)),
                      )
                    }
                  />
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION 1: HERO & KPI HIGHLIGHTS */}
      <section
        id="top"
        className="relative overflow-hidden border-b border-[#C89B3C]/30 bg-[#0B1F3A] text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(200,155,60,0.14),transparent_58%)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#F3D27A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C89B3C]" />
              {copy.hero.badge}
            </div>

            <h1 className="mt-6 font-serif text-3xl font-bold leading-[1.15] tracking-tight text-white sm:text-5xl lg:text-[3.35rem]">
              {copy.hero.headline}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200/90 sm:text-lg">
              {copy.hero.subheadline}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="#register"
                className="inline-flex items-center justify-center rounded-lg bg-[#C89B3C] px-6 py-3.5 text-sm font-bold text-[#0B1F3A] shadow-sm transition hover:bg-[#d7ab4b]"
              >
                {copy.hero.primaryCta}
              </a>
              <a
                href={lang === 'vi' ? '#hall-of-fame' : '#programs'}
                className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:border-white/50 hover:bg-white/10"
              >
                {copy.hero.secondaryCta}
              </a>
            </div>
          </div>

          {/* 4 Verified KPIs */}
          <div className="mt-12 grid grid-cols-2 gap-3.5 sm:gap-5 lg:mt-16 lg:grid-cols-4">
            {copy.hero.kpis.map((kpi) => (
              <div
                key={kpi.value + kpi.label}
                className="rounded-xl border border-white/12 bg-white/[0.04] p-4 sm:p-5"
              >
                <div className="font-serif text-3xl font-bold tracking-tight text-[#F3D27A] sm:text-4xl">
                  {kpi.value}
                </div>
                <p className="mt-1.5 text-xs leading-snug text-slate-200/85 sm:text-sm">
                  {kpi.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: DATA-DRIVEN PROOF */}
      <section id="proof" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A7222]">
            {copy.proof.eyebrow}
          </p>
          <h2 className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
            {copy.proof.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {copy.proof.subtitle}
          </p>
        </div>

        {lang === 'vi' ? (
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {/* VI Block 1: School stats */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
              <h3 className="text-lg font-bold text-[#0B1F3A]">{copy.proof.viSchoolsTitle}</h3>
              <p className="mt-1 text-xs text-slate-500">{copy.proof.viSchoolsNote}</p>
              <div className="mt-6 space-y-4">
                {VI_SCHOOL_STATS.map((item) => (
                  <div key={item.school}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0B1F3A]">{item.school}</span>
                      <span className="shrink-0 font-serif text-lg font-bold text-[#004488]">
                        {item.total}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#0B1F3A]"
                        style={{ width: `${Math.max(12, item.percent * 2.5)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.breakdown}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* VI Block 2: Decoding 74% non-English */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-[#0B1F3A]">{copy.proof.viTracksTitle}</h3>
                  <p className="mt-1 text-xs text-slate-500">{copy.proof.viTracksNote}</p>
                </div>
                <span className="shrink-0 rounded-lg border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-3 py-1 font-serif text-xl font-bold text-[#8B651A]">
                  74%
                </span>
              </div>
              <div className="mt-6 space-y-4">
                {VI_TRACK_BREAKDOWN.map((track) => (
                  <div
                    key={track.label}
                    className={`rounded-xl border p-4 ${
                      track.highlight
                        ? 'border-[#004488]/15 bg-[#F8FAFC]'
                        : 'border-slate-200/80 bg-white'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-bold text-[#0B1F3A]">{track.label}</span>
                      <span className="shrink-0 text-sm font-bold text-[#004488]">
                        {track.count} học sinh ({track.percent}%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full ${
                          track.highlight ? 'bg-[#C89B3C]' : 'bg-slate-400'
                        }`}
                        style={{ width: `${Math.max(14, track.percent * 2.2)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600">{track.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-10 space-y-6">
            {/* EN Block 1 & 2 */}
            <div className="grid gap-6 md:grid-cols-2">
              {copy.proof.enHighlights.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7"
                >
                  <div className="font-serif text-3xl font-bold text-[#004488]">{item.stat}</div>
                  <h3 className="mt-2 text-lg font-bold text-[#0B1F3A]">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>

            {/* EN Block 3: Global Alumni Highlights */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
              <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#9A7222]">
                {copy.proof.enAlumniTitle}
              </h3>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {copy.proof.enAlumni.map((alumnus) => (
                  <div
                    key={alumnus.name}
                    className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0B1F3A]">{alumnus.name}</span>
                      <span className="rounded-md bg-[#0B1F3A] px-2.5 py-0.5 text-xs font-bold text-[#F3D27A]">
                        {alumnus.score}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {alumnus.credential}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: FULL-NAME HALL OF FAME (34 VERIFIED STUDENTS) */}
      <section
        id="hall-of-fame"
        className="border-y border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A7222]">
                {copy.hallOfFame.eyebrow}
              </p>
              <h2 className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
                {copy.hallOfFame.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                {copy.hallOfFame.subtitle}
              </p>
            </div>
          </div>

          {/* Filter Tabs & Search */}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: copy.hallOfFame.filterAll },
                  { id: 1600, label: copy.hallOfFame.filter1600 },
                  { id: 1590, label: copy.hallOfFame.filter1590 },
                ] as const
              ).map((tab) => (
                <button
                  key={String(tab.id)}
                  type="button"
                  onClick={() => setScoreFilter(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                    scoreFilter === tab.id
                      ? 'bg-[#0B1F3A] text-white'
                      : 'border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-72">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.hallOfFame.searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#004488] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Student Cards Grid */}
          {visibleStudents.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              {copy.hallOfFame.emptyText}
            </div>
          ) : (
            <div className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleStudents.map((student) => (
                <article
                  key={student.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200/85 bg-[#F8FAFC]/70 p-4 transition hover:border-[#004488]/30 hover:bg-white"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-[#0B1F3A]">
                        {student.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        {lang === 'vi' ? `Khóa ${student.cohort}` : student.enGradeLabel}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 font-serif text-sm font-bold ${
                        student.score === 1600
                          ? 'bg-[#0B1F3A] text-[#F3D27A]'
                          : 'border border-[#004488]/25 bg-white text-[#004488]'
                      }`}
                    >
                      {student.score}
                    </span>
                  </div>
                  <p className="mt-3 border-t border-slate-200/70 pt-2.5 text-xs leading-relaxed text-slate-600">
                    {lang === 'vi' ? student.viDetail : student.enDetail}
                  </p>
                </article>
              ))}
            </div>
          )}

          {/* Expand / Collapse Button */}
          {searchQuery.trim().length === 0 && filteredStudents.length > INITIAL_VISIBLE_STUDENTS && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setShowAllStudents((prev) => !prev)}
                className="inline-flex items-center justify-center rounded-lg border border-[#0B1F3A]/25 bg-white px-6 py-2.5 text-sm font-semibold text-[#0B1F3A] transition hover:border-[#0B1F3A] hover:bg-slate-50"
              >
                {showAllStudents
                  ? copy.hallOfFame.showLess
                  : `${copy.hallOfFame.showAll} (${filteredStudents.length})`}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* EDITORIAL SPOTLIGHT SECTION: UNLOCK SAT 1600 BOOK */}
      <section
        id="unlock-sat-1600"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
            {/* Left Column: Minimalist Luxury 3D CSS Book Cover Mockup */}
            <div className="flex justify-center lg:col-span-5">
              <div className="relative py-4">
                {/* Soft editorial floor shadow */}
                <div
                  aria-hidden="true"
                  className="mx-auto h-6 w-52 rounded-full bg-[#0B1F3A]/20 blur-xl"
                />
                {/* 3D Book Volume (easy to swap with real cover image in /public later) */}
                <div className="relative -mt-6 flex h-[360px] w-[256px] flex-col justify-between overflow-hidden rounded-r-xl rounded-l-[3px] border border-[#C89B3C]/45 bg-[#0B1F3A] p-7 text-left shadow-[18px_22px_40px_rgba(11,31,58,0.28)] sm:h-[390px] sm:w-[276px]">
                  {/* Book spine crease */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/45 via-white/10 to-transparent"
                  />
                  {/* Subtle inner gold editorial frame */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3.5 rounded-r-md border border-[#C89B3C]/30"
                  />

                  <div className="relative pl-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C89B3C]">
                      {copy.bookSpotlight.coverEyebrow}
                    </p>
                    <div className="mt-3 h-px w-10 bg-[#C89B3C]/70" />
                  </div>

                  <div className="relative pl-2">
                    <div className="font-serif text-3xl font-bold leading-tight tracking-wide text-[#F3D27A] sm:text-[2.1rem]">
                      {copy.bookSpotlight.coverTitle}
                    </div>
                    <p className="mt-3 text-xs font-semibold tracking-wider text-slate-200/90">
                      {copy.bookSpotlight.coverSubtitle}
                    </p>
                  </div>

                  <div className="relative border-t border-[#C89B3C]/25 pl-2 pt-3">
                    <p className="text-[11px] font-medium tracking-wide text-slate-300">
                      {copy.bookSpotlight.coverFooter}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Bilingual Editorial Copy */}
            <div className="lg:col-span-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A7222]">
                {copy.bookSpotlight.badge}
              </p>
              <h2 className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
                {copy.bookSpotlight.title}
              </h2>
              <p className="mt-2 text-sm font-semibold text-[#004488] sm:text-base">
                {copy.bookSpotlight.subtitle}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                {copy.bookSpotlight.description}
              </p>

              {/* 3 Value Bullets */}
              <ul className="mt-6 space-y-3.5">
                {copy.bookSpotlight.bullets.map((b) => (
                  <li key={b.lead} className="flex gap-3 text-sm leading-relaxed text-slate-700">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C89B3C]"
                    />
                    <span>
                      <strong className="font-semibold text-[#0B1F3A]">{b.lead}</strong> {b.body}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Academic Highlight Box — Champagne Gold Left Accent */}
              <div className="mt-7 rounded-r-xl border border-slate-200/80 border-l-4 border-l-[#C89B3C] bg-[#F8FAFC] p-4 sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8B651A]">
                  {copy.bookSpotlight.academicBoxLabel}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {copy.bookSpotlight.academicBoxBody}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: 4-PILLAR ECOSYSTEM */}
      <section
        id="ecosystem"
        className="border-y border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A7222]">
              {copy.ecosystem.eyebrow}
            </p>
            <h2 className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
              {copy.ecosystem.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {copy.ecosystem.subtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {copy.ecosystem.pillars.map((pillar) => (
              <article
                key={pillar.number}
                className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC]/60 p-6 transition hover:border-[#004488]/30 hover:bg-white sm:p-7"
              >
                <span className="font-serif text-sm font-bold tracking-widest text-[#9A7222]">
                  {pillar.number}
                </span>
                <h3 className="mt-2 text-lg font-bold text-[#0B1F3A]">{pillar.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{pillar.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5: PROGRAMS & TUITION (DISTINCT FOR VI vs EN) */}
      <section id="programs" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A7222]">
            {copy.programs.eyebrow}
          </p>
          <h2 className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
            {copy.programs.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {copy.programs.subtitle}
          </p>
        </div>

        {lang === 'vi' ? (
          <div className="mt-10 overflow-hidden rounded-2xl border border-[#0B1F3A]/15 bg-white shadow-xs">
            <div className="border-b border-[#C89B3C]/30 bg-[#0B1F3A] px-6 py-6 text-white sm:px-8">
              <span className="inline-block rounded-full border border-[#C89B3C]/50 bg-[#C89B3C]/15 px-3 py-1 text-xs font-bold tracking-wide text-[#F3D27A]">
                {copy.programs.viClass.badge}
              </span>
              <h3 className="mt-3 font-serif text-2xl font-bold sm:text-3xl">
                {copy.programs.viClass.name}
              </h3>
              <p className="mt-1.5 text-sm text-slate-200">{copy.programs.viClass.schedule}</p>
            </div>
            <div className="p-6 sm:p-8">
              <p className="text-sm font-semibold text-[#004488]">{copy.programs.viClass.format}</p>
              <ul className="mt-5 grid gap-3.5 sm:grid-cols-2">
                {copy.programs.viClass.highlights.map((item) => (
                  <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate-700">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C89B3C]"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href="#register"
                  className="inline-flex items-center justify-center rounded-lg bg-[#0B1F3A] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#004488]"
                >
                  {copy.programs.viClass.ctaPrimary}
                </a>
                <a
                  href="tel:0812358277"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B1F3A] transition hover:border-[#0B1F3A]"
                >
                  {copy.programs.viClass.ctaHotline}
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-8">
            <p className="rounded-xl border border-slate-200/90 bg-white p-4 text-sm leading-relaxed text-slate-700">
              {copy.programs.enPricing.note}
            </p>

            <div className="mt-6 grid gap-5 lg:grid-cols-3">
              {copy.programs.enPricing.tiers.map((tier) => (
                <article
                  key={tier.name}
                  className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                    tier.popular
                      ? 'border-[#C89B3C] bg-[#0B1F3A] text-white shadow-md'
                      : 'border-slate-200/90 bg-white text-[#0B1F3A] shadow-xs'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif text-xl font-bold">{tier.name}</h3>
                      {tier.badge && (
                        <span className="rounded-full bg-[#C89B3C] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
                          {tier.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1 text-xs font-semibold ${
                        tier.popular ? 'text-[#F3D27A]' : 'text-[#004488]'
                      }`}
                    >
                      {tier.sessions}
                    </p>
                    <div className="mt-5 font-serif text-4xl font-bold tracking-tight">
                      {tier.price}
                    </div>
                    <p
                      className={`mt-1 text-xs font-medium ${
                        tier.popular ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {tier.unitPrice}
                    </p>
                    <p
                      className={`mt-5 border-t pt-4 text-sm leading-relaxed ${
                        tier.popular
                          ? 'border-white/15 text-slate-200'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {tier.description}
                    </p>
                  </div>

                  <a
                    href="#register"
                    className={`mt-7 inline-flex items-center justify-center rounded-lg px-5 py-3 text-sm font-bold transition ${
                      tier.popular
                        ? 'bg-[#C89B3C] text-[#0B1F3A] hover:bg-[#d7ab4b]'
                        : 'bg-[#0B1F3A] text-white hover:bg-[#004488]'
                    }`}
                  >
                    {copy.programs.enPricing.ctaLabel}
                  </a>
                </article>
              ))}
            </div>

            <p className="mt-6 text-center text-xs font-medium text-slate-600 sm:text-sm">
              {copy.programs.enPricing.founderAnchor}
            </p>
          </div>
        )}
      </section>

      {/* SECTION 6: DIAGNOSTIC REGISTRATION FORM */}
      <section
        id="register"
        className="border-t border-slate-200/80 bg-white py-16 sm:py-20"
      >
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9A7222]">
              {copy.register.eyebrow}
            </p>
            <h2 className="mt-2.5 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-3xl">
              {copy.register.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {copy.register.subtitle}
            </p>

            <div className="mt-7 space-y-3">
              <a
                href={copy.register.hotlineHref}
                target={lang === 'en' ? '_blank' : undefined}
                rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3.5 transition hover:border-[#004488]/40 hover:bg-white"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    {copy.register.hotlineLabel}
                  </div>
                  <div className="mt-0.5 text-base font-bold text-[#0B1F3A]">
                    {copy.register.hotlineDisplay}
                  </div>
                </div>
                <span className="text-sm font-bold text-[#004488]">→</span>
              </a>

              <Link
                href="/diagnostic"
                className="flex items-center justify-between rounded-xl border border-[#C89B3C]/40 bg-[#C89B3C]/10 px-4 py-3.5 text-sm font-bold text-[#0B1F3A] transition hover:bg-[#C89B3C]/20"
              >
                <span>{copy.register.openBluebookCta}</span>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-6 sm:p-8 lg:col-span-7">
            {formSubmitted ? (
              <div className="space-y-4 py-4">
                <div className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  {copy.register.submittedTitle}
                </div>
                <p className="text-sm leading-relaxed text-slate-700">
                  {copy.register.submittedBody}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/diagnostic"
                    className="inline-flex items-center justify-center rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#004488]"
                  >
                    {copy.register.openBluebookCta}
                  </Link>
                  <a
                    href={copy.register.hotlineHref}
                    target={lang === 'en' ? '_blank' : undefined}
                    rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] hover:border-[#0B1F3A]"
                  >
                    {copy.register.hotlineDisplay}
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                {lang === 'vi' ? (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        {copy.register.viFields.name} *
                      </label>
                      <input
                        type="text"
                        required
                        value={formState.name}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          {copy.register.viFields.phone} *
                        </label>
                        <input
                          type="tel"
                          required
                          value={formState.contact}
                          onChange={(e) => setFormState({ ...formState, contact: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          {copy.register.viFields.school}
                        </label>
                        <input
                          type="text"
                          value={formState.schoolOrScore}
                          onChange={(e) =>
                            setFormState({ ...formState, schoolOrScore: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        {copy.register.viFields.target}
                      </label>
                      <input
                        type="text"
                        value={formState.targetOrDate}
                        onChange={(e) =>
                          setFormState({ ...formState, targetOrDate: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          {copy.register.enFields.name} *
                        </label>
                        <input
                          type="text"
                          required
                          value={formState.name}
                          onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          {copy.register.enFields.contact} *
                        </label>
                        <input
                          type="text"
                          required
                          value={formState.contact}
                          onChange={(e) => setFormState({ ...formState, contact: e.target.value })}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          {copy.register.enFields.currentScore}
                        </label>
                        <input
                          type="text"
                          value={formState.schoolOrScore}
                          onChange={(e) =>
                            setFormState({ ...formState, schoolOrScore: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                          {copy.register.enFields.testDate}
                        </label>
                        <input
                          type="text"
                          value={formState.targetOrDate}
                          onChange={(e) =>
                            setFormState({ ...formState, targetOrDate: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                        {copy.register.enFields.timezone}
                      </label>
                      <input
                        type="text"
                        value={formState.timezone}
                        onChange={(e) => setFormState({ ...formState, timezone: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#004488] focus:outline-none"
                      />
                    </div>
                    <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs leading-relaxed text-slate-700">
                      <input
                        type="checkbox"
                        checked={formState.consent}
                        onChange={(e) => setFormState({ ...formState, consent: e.target.checked })}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#0B1F3A]"
                      />
                      <span>{copy.register.enFields.consentLabel}</span>
                    </label>
                  </>
                )}

                {formError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#0B1F3A] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#004488]"
                >
                  {copy.register.submitLabel}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-[#C89B3C]/25 bg-[#0B1F3A] text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-3">
          <div>
            <div className="text-sm font-black tracking-[0.14em] text-white">
              {copy.nav.brand}
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-400">{copy.footer.tagline}</p>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#F3D27A]">
              {copy.footer.lmsLinksTitle}
            </div>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/login" className="transition hover:text-white">
                  {copy.footer.lmsLogin}
                </Link>
              </li>
              <li>
                <Link href="/diagnostic" className="transition hover:text-white">
                  {copy.footer.lmsDiagnostic}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#F3D27A]">
              {copy.footer.contactTitle}
            </div>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href={copy.register.hotlineHref}
                  target={lang === 'en' ? '_blank' : undefined}
                  rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                  className="transition hover:text-white"
                >
                  {copy.register.hotlineLabel}: {copy.register.hotlineDisplay}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-400 sm:px-6">
            {copy.footer.copyright}
          </div>
        </div>
      </footer>
    </div>
  );
}
