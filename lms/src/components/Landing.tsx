'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { LANDING_CONTENT, type Lang } from '@/data/content';
import { HALL_OF_FAME_STUDENTS } from '@/data/students';

const STORAGE_KEY = 'sat_ducan_lang';
const DEFAULT_VISIBLE_COUNT = 12;

export interface AdminLandingBlock {
  title: string;
  body: string;
}

const DEFAULT_ADMIN_BLOCKS: AdminLandingBlock[] = [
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

function resolveInitialLang(): Lang {
  if (typeof window === 'undefined') return 'vi';
  const param = new URLSearchParams(window.location.search).get('lang')?.toLowerCase();
  if (param === 'en' || param === 'vi') return param;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'en' || stored === 'vi') return stored;
  return 'vi';
}

function UnlockBookMockup({
  coverImage,
  tagline,
  brand,
}: {
  coverImage?: string;
  tagline: string;
  brand: string;
}) {
  if (coverImage) {
    return (
      <div className="relative mx-auto w-full max-w-[300px]">
        <div className="absolute -inset-4 rounded-3xl bg-[#C89B3C]/15 blur-2xl" aria-hidden="true" />
        <img
          src={coverImage}
          alt="Unlock SAT 1600"
          className="relative w-full rounded-xl shadow-[0_24px_50px_-14px_rgba(11,31,58,0.45)] border border-[#C89B3C]/30"
        />
      </div>
    );
  }

  return (
    <div className="relative mx-auto w-full max-w-[300px] py-3 [perspective:1200px]">
      <div
        className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-[#0B1F3A]/20 via-[#C89B3C]/20 to-transparent blur-2xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto aspect-[3/4.25] w-full rounded-r-2xl rounded-l-[6px] bg-gradient-to-br from-[#102A4C] via-[#0B1F3A] to-[#061325] text-white shadow-[18px_24px_48px_-12px_rgba(11,31,58,0.55)] border border-[#C89B3C]/45 transition-transform duration-500 hover:-translate-y-1">
        {/* Book spine */}
        <div
          className="absolute inset-y-0 left-0 w-5 rounded-l-[6px] bg-gradient-to-r from-[#040c18] via-[#13325b] to-[#0B1F3A] border-r border-[#C89B3C]/35"
          aria-hidden="true"
        />
        {/* Subtle page edge */}
        <div
          className="absolute inset-y-2.5 -right-1.5 w-1.5 rounded-r bg-gradient-to-b from-[#f3efe4] via-[#e4dcc8] to-[#d6ccb2] shadow-inner"
          aria-hidden="true"
        />
        {/* Inner gold frame */}
        <div className="relative flex h-full flex-col justify-between pl-9 pr-6 py-7">
          <div className="border border-[#C89B3C]/40 rounded-lg p-5 h-full flex flex-col justify-between bg-white/[0.02]">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#E5C26E]">
                DIGITAL SAT EDITION
              </p>
              <div className="mt-3 h-px w-12 bg-[#C89B3C]" />
            </div>

            <div className="my-auto py-4">
              <p className="font-serif text-xs uppercase tracking-[0.22em] text-slate-300">
                THE CORE PLAYBOOK
              </p>
              <h3 className="mt-2 font-serif text-[2rem] leading-[1.08] font-bold tracking-tight text-white">
                UNLOCK
                <span className="block text-[#E5C26E]">SAT 1600</span>
              </h3>
              <p className="mt-3 text-xs font-medium tracking-wide text-slate-200/90">
                {tagline}
              </p>
            </div>

            <div className="border-t border-[#C89B3C]/35 pt-3.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#E5C26E]">
                {brand}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-300">Reading & Writing • Math</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Landing({
  initial,
  edit = false,
}: {
  initial: AdminLandingBlock[];
  edit?: boolean;
}) {
  const [lang, setLang] = useState<Lang>('vi');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hall of Fame filters
  const [scoreFilter, setScoreFilter] = useState<'all' | '1600' | '1590'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllStudents, setShowAllStudents] = useState(false);

  // Registration form state
  const [formName, setFormName] = useState('');
  const [formContact, setFormContact] = useState('');
  const [formThird, setFormThird] = useState('');
  const [formFourth, setFormFourth] = useState('');
  const [formFifth, setFormFifth] = useState('');
  const [enAgreed, setEnAgreed] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);

  // Preserved Admin editable highlights state (only used on /admin/landing when edit === true)
  const [items, setItems] = useState<AdminLandingBlock[]>(
    initial.length ? initial : DEFAULT_ADMIN_BLOCKS,
  );
  const [dragIndex, setDragIndex] = useState(-1);
  const [adminMsg, setAdminMsg] = useState('');

  useEffect(() => {
    setLang(resolveInitialLang());
  }, []);

  const content = LANDING_CONTENT[lang];

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.title = content.meta.title;
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', content.meta.description);
  }, [lang, content.meta.title, content.meta.description]);

  function handleLanguageSwitch(nextLang: Lang) {
    setLang(nextLang);
    setFormError('');
    setFormSubmitted(false);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, nextLang);
      const url = new URL(window.location.href);
      url.searchParams.set('lang', nextLang);
      window.history.replaceState({}, '', url.toString());
    }
  }

  function moveAdminBlock(i: number, j: number) {
    if (Math.min(i, j) < 0 || j >= items.length) return;
    const next = items.slice();
    next.splice(j, 0, next.splice(i, 1)[0]);
    setItems(next);
    setDragIndex(-1);
  }

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return HALL_OF_FAME_STUDENTS.filter((student) => {
      if (scoreFilter === '1600' && student.score !== 1600) return false;
      if (scoreFilter === '1590' && student.score !== 1590) return false;
      if (!q) return true;
      const haystack = `${student.name} ${student.birthYear} ${student.viTrack} ${student.enTrack} ${student.enGrade} ${student.score}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [scoreFilter, searchQuery]);

  const isSearching = searchQuery.trim().length > 0;
  const visibleStudents =
    showAllStudents || isSearching
      ? filteredStudents
      : filteredStudents.slice(0, DEFAULT_VISIBLE_COUNT);

  function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!formName.trim() || !formContact.trim()) {
      setFormError(
        lang === 'vi'
          ? 'Vui lòng nhập họ tên và số điện thoại / Zalo.'
          : 'Please enter your name and WhatsApp or Email.',
      );
      return;
    }
    if (lang === 'en' && !enAgreed) {
      setFormError(content.register.fields.checkboxError || 'Please check the confirmation box.');
      return;
    }
    setFormSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0B1F3A] selection:bg-[#C89B3C]/25">
      {/* STICKY NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <a href="#" className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B1F3A] font-serif text-sm font-bold text-[#E5C26E] shadow-sm">
              DA
            </span>
            <div className="min-w-0">
              <strong className="block truncate text-sm font-extrabold tracking-wide text-[#0B1F3A] sm:text-base">
                {content.nav.brand}
              </strong>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                {content.nav.brandSub}
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary Navigation">
            {content.nav.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-semibold text-slate-600 transition hover:text-[#0B1F3A]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switcher (VI | EN) */}
            <div
              className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => handleLanguageSwitch('vi')}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === 'vi'
                    ? 'bg-[#0B1F3A] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('en')}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === 'en'
                    ? 'bg-[#0B1F3A] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/login"
              className="rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#14335e] sm:px-4 sm:text-sm"
            >
              {content.nav.loginCta}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-2">
              {content.nav.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* SECTION 1: HERO & KPI HIGHLIGHTS */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#07162B] via-[#0B1F3A] to-[#11315B] text-white border-b-4 border-[#C89B3C]">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#C89B3C]/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/50 bg-[#C89B3C]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#F0D182]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E5C26E]" />
              {content.hero.badge}
            </span>

            <h1 className="mt-5 font-serif text-3xl font-bold leading-[1.14] tracking-tight text-white sm:text-5xl lg:text-[3.35rem]">
              {content.hero.headline}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {content.hero.subheadline}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={content.hero.primaryHref}
                className="inline-flex items-center justify-center rounded-xl bg-[#C89B3C] px-6 py-3.5 text-center text-sm font-extrabold text-[#07162B] shadow-lg shadow-black/20 transition hover:bg-[#d8ad4e] sm:text-base"
              >
                {content.hero.primaryCta}
              </a>
              <a
                href={content.hero.secondaryHref}
                className="inline-flex items-center justify-center rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-center text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20 sm:text-base"
              >
                {content.hero.secondaryCta}
              </a>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="mt-12 grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {content.hero.kpis.map((kpi) => (
              <div
                key={kpi.value + kpi.label}
                className="rounded-2xl border border-white/15 bg-white/[0.07] p-4 backdrop-blur-sm sm:p-5"
              >
                <div className="font-serif text-3xl font-bold tracking-tight text-[#F0D182] sm:text-4xl">
                  {kpi.value}
                </div>
                <p className="mt-1.5 text-xs font-medium leading-snug text-slate-200 sm:text-sm">
                  {kpi.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: DATA-DRIVEN PROOF */}
      <section id="proof" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#9A7220]">
            {content.proof.badge}
          </p>
          <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
            {content.proof.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {content.proof.subtitle}
          </p>
        </div>

        {lang === 'vi' && content.proof.viSchools && content.proof.viTracks ? (
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {/* Block 1: Schools breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <h3 className="text-lg font-extrabold text-[#0B1F3A]">
                  Thống kê theo trường (34 học sinh 1590–1600)
                </h3>
                <span className="rounded-full bg-[#0B1F3A]/10 px-3 py-1 text-xs font-bold text-[#0B1F3A]">
                  34 học sinh
                </span>
              </div>
              <div className="mt-5 space-y-4">
                {content.proof.viSchools.map((s) => (
                  <div key={s.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-bold text-[#0B1F3A]">{s.name}</span>
                      <span className="shrink-0 font-serif text-lg font-bold text-[#9A7220]">
                        {s.count}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0B1F3A] to-[#C89B3C]"
                        style={{ width: `${Math.round((s.count / 11) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{s.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Block 2: 74% Non-English Track Breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <h3 className="text-lg font-extrabold text-[#0B1F3A]">
                    Giải mã 74% không phải Chuyên Anh
                  </h3>
                  <span className="rounded-full bg-[#C89B3C]/15 px-3 py-1 text-xs font-bold text-[#8A6417]">
                    25 / 34 bạn
                  </span>
                </div>
                <div className="mt-5 space-y-4">
                  {content.proof.viTracks.map((t) => (
                    <div key={t.name} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0B1F3A]">{t.name}</span>
                        <span className="text-sm font-extrabold text-[#0B1F3A]">
                          {t.count} bạn ({Math.round((t.count / 34) * 100)}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.round((t.count / 34) * 100)}%`,
                            backgroundColor: t.accent,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">{t.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-5 rounded-xl bg-[#0B1F3A] px-4 py-3 text-xs font-medium leading-relaxed text-slate-100">
                Digital SAT Reading & Writing là bài thi tư duy logic có cấu trúc — không phụ thuộc cảm tính bản ngữ. Học sinh khối Tự nhiên hoàn toàn có thể đạt 1590–1600 ngay từ lớp 10–11.
              </p>
            </div>
          </div>
        ) : (
          /* EN Mode: 3 Global Highlight Blocks (No VN specialized school chart) */
          <div className="mt-10 space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {content.proof.enHighlights?.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <span className="inline-block rounded-full bg-[#C89B3C]/15 px-3 py-1 text-xs font-extrabold text-[#8A6417]">
                    {item.stat}
                  </span>
                  <h3 className="mt-3 font-serif text-xl font-bold text-[#0B1F3A]">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#C89B3C]/35 bg-[#0B1F3A] p-6 text-white shadow-md sm:p-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#E5C26E]">
                {content.proof.enAlumniTitle}
              </p>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {content.proof.enAlumni?.map((alum) => (
                  <div
                    key={alum.name}
                    className="rounded-xl border border-white/15 bg-white/[0.06] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-base font-bold text-white">{alum.name}</strong>
                      <span className="shrink-0 rounded-md bg-[#C89B3C] px-2 py-0.5 text-xs font-extrabold text-[#07162B]">
                        {alum.score}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-200">
                      {alum.achievement}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: FULL-NAME HALL OF FAME (34 STUDENTS) */}
      <section id="hall-of-fame" className="border-y border-slate-200 bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#9A7220]">
                {content.hallOfFame.badge}
              </p>
              <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
                {content.hallOfFame.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                {content.hallOfFame.subtitle}
              </p>
            </div>

            {/* Search input */}
            <div className="w-full lg:w-80">
              <label className="relative block">
                <span className="sr-only">{content.hallOfFame.searchPlaceholder}</span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={content.hallOfFame.searchPlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-4 pr-10 text-sm text-[#0B1F3A] placeholder:text-slate-400 focus:border-[#0B1F3A] focus:bg-white focus:outline-none"
                />
                <svg
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"
                  />
                </svg>
              </label>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="mt-6 flex flex-wrap gap-2">
            {(
              [
                { key: 'all', label: content.hallOfFame.tabAll },
                { key: '1600', label: content.hallOfFame.tab1600 },
                { key: '1590', label: content.hallOfFame.tab1590 },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setScoreFilter(tab.key)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  scoreFilter === tab.key
                    ? 'bg-[#0B1F3A] text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-[#0B1F3A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Student Grid */}
          {visibleStudents.length === 0 ? (
            <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              {content.hallOfFame.emptyState}
            </p>
          ) : (
            <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleStudents.map((student) => (
                <article
                  key={student.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 transition hover:border-[#C89B3C]/60 hover:bg-white hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-slate-400">
                        #{String(student.id).padStart(2, '0')}
                      </span>
                      <h3 className="truncate text-base font-extrabold text-[#0B1F3A]">
                        {student.name}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-black tracking-wide ${
                        student.score === 1600
                          ? 'bg-[#0B1F3A] text-[#F0D182]'
                          : 'bg-[#C89B3C]/20 text-[#7D5A13]'
                      }`}
                    >
                      {student.score}
                    </span>
                  </div>

                  <div className="mt-3 border-t border-slate-200/70 pt-2.5">
                    <span className="inline-block rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                      {lang === 'vi' ? student.birthYear : student.enGrade}
                    </span>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {lang === 'vi' ? student.viTrack : student.enTrack}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Expand / Collapse button */}
          {!isSearching && filteredStudents.length > DEFAULT_VISIBLE_COUNT && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setShowAllStudents((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#0B1F3A] bg-white px-6 py-3 text-sm font-extrabold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white"
              >
                {showAllStudents
                  ? content.hallOfFame.collapseLabel
                  : content.hallOfFame.showAllLabel}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: EDITORIAL SPOTLIGHT — BOOK "UNLOCK SAT 1600" */}
      <section id="book" className="relative overflow-hidden bg-[#F4F6FA] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#C89B3C]/30 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(11,31,58,0.2)] sm:p-10 lg:p-14">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left Column: Book Visual (Top on mobile) */}
              <div className="lg:col-span-5">
                <UnlockBookMockup
                  coverImage={content.bookSpotlight.coverImage}
                  tagline={content.bookSpotlight.coverTagline}
                  brand={content.nav.brand}
                />
              </div>

              {/* Right Column: Editorial Bilingual Content */}
              <div className="lg:col-span-7">
                <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em] text-[#9A7220]">
                  <span className="h-px w-6 bg-[#C89B3C]" />
                  {content.bookSpotlight.badge}
                </p>

                <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
                  {content.bookSpotlight.headline}
                </h2>

                <p className="mt-2 text-base font-bold text-[#1B3A63] sm:text-lg">
                  {content.bookSpotlight.subtitle}
                </p>

                <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {content.bookSpotlight.description}
                </p>

                <ul className="mt-6 space-y-3.5">
                  {content.bookSpotlight.bullets.map((bullet) => (
                    <li key={bullet.title} className="flex items-start gap-3">
                      <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B1F3A] text-[#E5C26E]">
                        <svg
                          className="h-3 w-3"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={3}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                      <span className="text-sm leading-relaxed text-slate-700">
                        <strong className="font-bold text-[#0B1F3A]">{bullet.title}</strong>{' '}
                        {bullet.detail}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Academic Highlight Box — Champagne Gold Left Border */}
                <div className="mt-7 rounded-r-2xl border-l-4 border-[#C89B3C] bg-[#FBF8F0] p-5">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8E6919]">
                    {content.bookSpotlight.academicHighlight.label}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-[#1E293B]">
                    {content.bookSpotlight.academicHighlight.content}
                  </p>
                  {content.bookSpotlight.academicHighlight.verifiedQuote && (
                    <blockquote className="mt-3 border-t border-[#C89B3C]/25 pt-3 font-serif italic text-sm text-[#0B1F3A]">
                      &ldquo;{content.bookSpotlight.academicHighlight.verifiedQuote}&rdquo;
                    </blockquote>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: 4-PILLAR LEARNING ECOSYSTEM */}
      <section id="ecosystem" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#9A7220]">
            {content.ecosystem.badge}
          </p>
          <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
            {content.ecosystem.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {content.ecosystem.subtitle}
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {content.ecosystem.pillars.map((pillar) => (
            <article
              key={pillar.index}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#C89B3C]/60 hover:shadow-md"
            >
              <span className="font-serif text-3xl font-bold text-[#C89B3C]">{pillar.index}</span>
              <h3 className="mt-3 text-base font-extrabold leading-snug text-[#0B1F3A]">
                {pillar.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{pillar.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 6: PROGRAMS & TUITION (VI vs EN) */}
      <section id="programs" className="border-y border-slate-200 bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#9A7220]">
              {content.programs.badge}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
              {content.programs.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {content.programs.subtitle}
            </p>
          </div>

          {lang === 'vi' && content.programs.viClass ? (
            <div className="mt-10 overflow-hidden rounded-3xl border border-[#C89B3C]/40 bg-gradient-to-br from-[#0B1F3A] to-[#12335E] p-6 text-white shadow-xl sm:p-10">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-8">
                  <span className="inline-block rounded-full bg-[#C89B3C] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#07162B]">
                    {content.programs.viClass.tag}
                  </span>
                  <h3 className="mt-4 font-serif text-2xl font-bold text-white sm:text-3xl">
                    {content.programs.viClass.name}
                  </h3>
                  <p className="mt-2 text-sm font-medium text-[#F0D182]">
                    {content.programs.viClass.schedule}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-200">
                    <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5">
                      {content.programs.viClass.format}
                    </span>
                    <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5">
                      {content.programs.viClass.teacher}
                    </span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-slate-100">
                    {content.programs.viClass.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5C26E]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-6 backdrop-blur-sm lg:col-span-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F0D182]">
                    {content.programs.viClass.hotlineLabel}
                  </p>
                  <a
                    href={content.programs.viClass.hotlineHref}
                    className="mt-1 block font-serif text-3xl font-bold text-white hover:text-[#F0D182]"
                  >
                    {content.programs.viClass.hotlineDisplay}
                  </a>
                  <a
                    href="#register"
                    className="mt-5 block w-full rounded-xl bg-[#C89B3C] px-5 py-3.5 text-center text-sm font-extrabold text-[#07162B] shadow-md transition hover:bg-[#d8ad4e]"
                  >
                    {content.programs.viClass.primaryCta}
                  </a>
                </div>
              </div>
            </div>
          ) : (
            content.programs.enPricing && (
              <div className="mt-8">
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm leading-relaxed text-slate-700">
                  {content.programs.enPricing.transparencyNote}
                </p>

                <div className="mt-7 grid gap-6 lg:grid-cols-3">
                  {content.programs.enPricing.packages.map((pkg) => (
                    <article
                      key={pkg.name}
                      className={`relative flex flex-col justify-between rounded-2xl p-6 transition ${
                        pkg.featured
                          ? 'border-2 border-[#C89B3C] bg-[#0B1F3A] text-white shadow-xl'
                          : 'border border-slate-200 bg-[#F8FAFC] text-[#0B1F3A] shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-serif text-2xl font-bold">{pkg.name}</h3>
                          {pkg.badge && (
                            <span className="rounded-full bg-[#C89B3C] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#07162B]">
                              {pkg.badge}
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1 text-xs font-bold uppercase tracking-wider ${
                            pkg.featured ? 'text-[#F0D182]' : 'text-slate-500'
                          }`}
                        >
                          {pkg.sessions}
                        </p>

                        <div className="mt-5 border-y border-current/15 py-4">
                          <div className="font-serif text-4xl font-bold">{pkg.price}</div>
                          <p
                            className={`mt-1 text-xs font-semibold ${
                              pkg.featured ? 'text-slate-300' : 'text-slate-600'
                            }`}
                          >
                            {pkg.perSession}
                          </p>
                        </div>

                        <p
                          className={`mt-4 text-sm leading-relaxed ${
                            pkg.featured ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {pkg.idealFor}
                        </p>

                        <ul className="mt-5 space-y-2.5 text-sm">
                          {pkg.highlights.map((h) => (
                            <li key={h} className="flex items-start gap-2.5">
                              <span
                                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                                  pkg.featured ? 'bg-[#E5C26E]' : 'bg-[#0B1F3A]'
                                }`}
                              />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href="#register"
                        className={`mt-7 block w-full rounded-xl px-4 py-3 text-center text-sm font-extrabold transition ${
                          pkg.featured
                            ? 'bg-[#C89B3C] text-[#07162B] hover:bg-[#d8ad4e]'
                            : 'bg-[#0B1F3A] text-white hover:bg-[#14335e]'
                        }`}
                      >
                        {content.programs.enPricing?.ctaLabel}
                      </a>
                    </article>
                  ))}
                </div>

                <p className="mt-6 text-center text-sm font-medium text-slate-600">
                  {content.programs.enPricing.founderAnchor}
                </p>
              </div>
            )
          )}
        </div>
      </section>

      {/* SECTION 7: DIAGNOSTIC REGISTRATION FORM */}
      <section id="register" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#9A7220]">
              {content.register.badge}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-4xl">
              {content.register.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {content.register.subtitle}
            </p>

            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {content.register.contactTitle}
              </p>
              <a
                href={content.register.contactHref}
                target={lang === 'en' ? '_blank' : undefined}
                rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                className="mt-1 inline-flex items-center gap-2 font-serif text-2xl font-bold text-[#0B1F3A] hover:text-[#9A7220]"
              >
                {content.register.contactValue}
              </a>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {content.register.contactNote}
              </p>
            </div>

            <div className="mt-5">
              <Link
                href="/diagnostic"
                className="inline-flex items-center text-sm font-extrabold text-[#0B1F3A] underline decoration-[#C89B3C] decoration-2 underline-offset-4 hover:text-[#9A7220]"
              >
                {content.register.directDiagnosticLabel}
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-8 lg:col-span-7">
            {formSubmitted ? (
              <div className="space-y-4 py-4">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="font-serif text-2xl font-bold text-[#0B1F3A]">
                  {content.register.successTitle}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {content.register.successBody}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/diagnostic"
                    className="rounded-xl bg-[#0B1F3A] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#14335e]"
                  >
                    {content.register.openDiagnosticCta}
                  </Link>
                  <a
                    href={content.register.contactHref}
                    target={lang === 'en' ? '_blank' : undefined}
                    rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                    className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-[#0B1F3A] hover:bg-slate-50"
                  >
                    {content.register.contactValue}
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                      {content.register.fields.name} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder={content.register.fields.namePlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                      {content.register.fields.contact} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formContact}
                      onChange={(e) => setFormContact(e.target.value)}
                      placeholder={content.register.fields.contactPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                      {content.register.fields.third}
                    </label>
                    <input
                      type="text"
                      value={formThird}
                      onChange={(e) => setFormThird(e.target.value)}
                      placeholder={content.register.fields.thirdPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                      {content.register.fields.fourth}
                    </label>
                    <input
                      type="text"
                      value={formFourth}
                      onChange={(e) => setFormFourth(e.target.value)}
                      placeholder={content.register.fields.fourthPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                </div>

                {lang === 'en' && content.register.fields.fifth && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                      {content.register.fields.fifth}
                    </label>
                    <input
                      type="text"
                      value={formFifth}
                      onChange={(e) => setFormFifth(e.target.value)}
                      placeholder={content.register.fields.fifthPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0B1F3A] focus:outline-none"
                    />
                  </div>
                )}

                {lang === 'en' && content.register.fields.checkboxLabel && (
                  <label className="flex items-start gap-3 rounded-xl border border-[#C89B3C]/40 bg-[#FBF8F0] p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enAgreed}
                      onChange={(e) => setEnAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#0B1F3A]"
                      required
                    />
                    <span className="text-xs leading-relaxed text-slate-700">
                      {content.register.fields.checkboxLabel}
                    </span>
                  </label>
                )}

                {formError && (
                  <p className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#0B1F3A] px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-[#14335e] sm:text-base"
                >
                  {content.register.submitLabel}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* PRESERVED ADMIN DRAG-AND-DROP BLOCK EDITOR (ONLY WHEN edit === true ON /admin/landing) */}
      {edit && (
        <section className="border-t-2 border-dashed border-[#C89B3C] bg-amber-50/40 py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-lg font-extrabold text-[#0B1F3A]">
              Chỉnh sửa các khối nổi bật (Admin /admin/landing)
            </h2>
            <div className="mt-4 grid gap-5 md:grid-cols-3">
              {items.map((b, i) => (
                <article
                  key={i}
                  className="panel space-y-3"
                  draggable
                  onDragStart={() => setDragIndex(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => moveAdminBlock(dragIndex, i)}
                >
                  <strong className="text-sky-700">0{i + 1}</strong>
                  <input
                    className="w-full"
                    value={b.title}
                    onChange={(e) =>
                      setItems(items.map((v, j) => (i === j ? { ...v, title: e.target.value } : v)))
                    }
                  />
                  <textarea
                    className="w-full"
                    rows={4}
                    value={b.body}
                    onChange={(e) =>
                      setItems(items.map((v, j) => (i === j ? { ...v, body: e.target.value } : v)))
                    }
                  />
                  <div className="bar">
                    <button type="button" className="quiet" onClick={() => moveAdminBlock(i, i - 1)}>
                      ←
                    </button>
                    <button type="button" className="quiet" onClick={() => moveAdminBlock(i, i + 1)}>
                      →
                    </button>
                    <button
                      type="button"
                      disabled={items.length < 2}
                      onClick={() => setItems(items.filter((_, j) => j !== i))}
                    >
                      Gỡ khối
                    </button>
                  </div>
                </article>
              ))}
            </div>
            <div className="bar mt-5">
              <span className="text-sm text-slate-600">Kéo thả các khối để đổi thứ tự</span>
              <button
                type="button"
                className="quiet"
                onClick={() => setItems([...items, { title: 'Mục mới', body: '' }])}
              >
                Thêm khối
              </button>
              <button
                type="button"
                className="action"
                onClick={async () => {
                  const r = await fetch('/api/admin/landing', {
                    method: 'POST',
                    body: JSON.stringify({ items }),
                  });
                  setAdminMsg(
                    r.ok ? 'Đã cập nhật trang chủ.' : 'Kiểm tra tiêu đề và nội dung từng khối.',
                  );
                }}
              >
                Lưu trang chủ
              </button>
              {adminMsg && <span className="text-sm font-semibold text-[#0B1F3A]">{adminMsg}</span>}
            </div>
          </div>
        </section>
      )}

      {/* FOOTER (PRESERVING ALL LMS ROUTES) */}
      <footer className="bg-[#07162B] text-slate-300 border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <strong className="font-serif text-lg font-bold tracking-wide text-white">
                {content.footer.brand}
              </strong>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {content.footer.tagline}
              </p>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#E5C26E]">
                {content.footer.lmsLinksTitle}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {content.footer.lmsLinks.map((lnk) => (
                  <li key={lnk.href}>
                    <Link href={lnk.href} className="hover:text-white transition">
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#E5C26E]">
                {content.footer.contactTitle}
              </p>
              <a
                href={content.footer.contactHref}
                target={lang === 'en' ? '_blank' : undefined}
                rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                className="mt-3 inline-block text-sm font-semibold text-white hover:text-[#F0D182]"
              >
                {content.footer.contactDisplay}
              </a>
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 text-xs text-slate-500">
            {content.footer.copyright}
          </div>
        </div>
      </footer>
    </div>
  );
}
