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
        <div className="absolute -inset-4 rounded-3xl bg-[#004488]/15 blur-2xl" aria-hidden="true" />
        <img
          src={coverImage}
          alt="Unlock SAT 1600"
          className="relative w-full rounded-xl shadow-[0_24px_50px_-14px_rgba(0,51,102,0.45)] border-2 border-[#FFD700]/60"
        />
      </div>
    );
  }

  return (
    <div className="relative mx-auto w-full max-w-[300px] py-3 [perspective:1200px]">
      <div
        className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-[#004488]/25 via-[#FFD700]/20 to-transparent blur-2xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto aspect-[3/4.25] w-full rounded-r-2xl rounded-l-[6px] bg-gradient-to-br from-[#004488] via-[#003974] to-[#002855] text-white shadow-[18px_24px_48px_-12px_rgba(0,51,102,0.55)] border border-[#FFD700]/60 transition-transform duration-500 hover:-translate-y-1">
        {/* Book spine */}
        <div
          className="absolute inset-y-0 left-0 w-5 rounded-l-[6px] bg-gradient-to-r from-[#001d3d] via-[#003366] to-[#004488] border-r border-[#FFD700]/45"
          aria-hidden="true"
        />
        {/* Page edge */}
        <div
          className="absolute inset-y-2.5 -right-1.5 w-1.5 rounded-r bg-gradient-to-b from-[#f8fafc] via-[#e2e8f0] to-[#cbd5e1] shadow-inner"
          aria-hidden="true"
        />
        {/* Inner gold frame */}
        <div className="relative flex h-full flex-col justify-between pl-9 pr-6 py-7">
          <div className="border border-[#FFD700]/55 rounded-lg p-5 h-full flex flex-col justify-between bg-white/[0.03]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#FFD700]">
                  DIGITAL SAT EDITION
                </p>
                <div className="mt-2 h-0.5 w-10 bg-[#FFD700]" />
              </div>
              <img
                src="/logo-ducan.png"
                alt={brand}
                className="h-9 w-9 rounded-full object-cover ring-2 ring-[#FFD700] bg-white shrink-0"
              />
            </div>

            <div className="my-auto py-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-200">
                THE CORE PLAYBOOK
              </p>
              <h3 className="mt-2 text-[2rem] leading-[1.06] font-black tracking-tight text-white">
                UNLOCK
                <span className="block text-[#FFD700]">SAT 1600</span>
              </h3>
              <p className="mt-3 text-xs font-semibold tracking-wide text-blue-100">{tagline}</p>
            </div>

            <div className="border-t border-[#FFD700]/40 pt-3.5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#FFD700]">{brand}</p>
              <p className="mt-0.5 text-[11px] text-blue-100/90">Reading & Writing • Math</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Landing({ initial, edit = false }: { initial: AdminLandingBlock[]; edit?: boolean }) {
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
  const [items, setItems] = useState<AdminLandingBlock[]>(initial.length ? initial : DEFAULT_ADMIN_BLOCKS);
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
      const haystack =
        `${student.name} ${student.birthYear} ${student.viTrack} ${student.enTrack} ${student.enGrade} ${student.score}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [scoreFilter, searchQuery]);

  const isSearching = searchQuery.trim().length > 0;
  const visibleStudents =
    showAllStudents || isSearching ? filteredStudents : filteredStudents.slice(0, DEFAULT_VISIBLE_COUNT);

  const [sending, wait] = useState(false);
  async function handleRegisterSubmit(e: FormEvent) {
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
    if (sending || edit) return;
    wait(true);
    try {
      const r = await fetch('/api/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          fullName: formName,
          contact: formContact,
          schoolOrScore: formThird,
          targetDateOrScore: formFourth,
          timeZone: formFifth,
        }),
      });
      if (r.status === 400)
        return setFormError(
          lang === 'vi'
            ? 'Kiểm tra họ tên, email hoặc số điện thoại (8–15 chữ số).'
            : 'Check your name, email or phone number (8–15 digits).',
        );
      if (!r.ok) throw Error();
      setFormSubmitted(true);
    } catch {
      setFormError(
        lang === 'vi'
          ? 'Chưa gửi được. Hãy thử lại sau một phút.'
          : 'Unable to send. Please try again in a minute.',
      );
    } finally {
      wait(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#003366] selection:bg-[#FFD700]/35">
      {/* STICKY NAVBAR — EXACT WEBTEST & LMS HEADER STYLE */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#004488] to-[#003366] text-white border-b-4 border-[#FFD700] shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#" className="flex items-center gap-3 min-w-0">
            <img
              src="/logo-ducan.png"
              alt={content.nav.brand}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-[#FFD700] bg-white shadow-sm"
            />
            <div className="min-w-0">
              <strong className="block truncate text-sm font-black tracking-wide text-white sm:text-base">
                {lang === 'vi' ? (
                  <>
                    SAT THỦ KHOA <span className="text-[#FFD700]">ĐỨC AN</span>
                  </>
                ) : (
                  <>
                    DUC AN <span className="text-[#FFD700]">SAT PREP</span>
                  </>
                )}
              </strong>
              <span className="hidden text-[11px] font-medium text-blue-100/90 sm:block">
                {content.nav.brandSub}
              </span>
            </div>
          </a>

          <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary Navigation">
            {content.nav.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-bold text-blue-100 transition hover:text-[#FFD700]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Switcher (VI | EN) */}
            <div
              className="inline-flex items-center rounded-full border border-white/25 bg-[#002855]/80 p-0.5 text-xs font-extrabold"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => handleLanguageSwitch('vi')}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === 'vi' ? 'bg-[#FFD700] text-[#003366] shadow-sm' : 'text-blue-100 hover:text-white'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('en')}
                className={`rounded-full px-2.5 py-1 transition ${
                  lang === 'en' ? 'bg-[#FFD700] text-[#003366] shadow-sm' : 'text-blue-100 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <Link
              href="/login"
              className="rounded-lg bg-[#FFD700] px-3.5 py-2 text-xs font-black text-[#003366] shadow-sm transition hover:bg-[#ffdf33] sm:px-4 sm:text-sm"
            >
              {content.nav.loginCta}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white lg:hidden"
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
          <div className="border-t border-white/15 bg-[#002c5c] px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1.5">
              {content.nav.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-bold text-blue-100 hover:bg-white/10 hover:text-[#FFD700]"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* SECTION 1: HERO & KPI HIGHLIGHTS — WEBTEST BRAND GRADIENT */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#004488] via-[#003974] to-[#003366] text-white">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FFD700]/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FFD700]/60 bg-[#FFD700]/15 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD700]">
              <span className="h-2 w-2 rounded-full bg-[#FFD700]" />
              {content.hero.badge}
            </span>

            <h1 className="mt-5 text-3xl font-black leading-[1.14] tracking-tight text-white sm:text-5xl lg:text-[3.35rem]">
              {content.hero.headline}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-blue-100 sm:text-lg">
              {content.hero.subheadline}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={content.hero.primaryHref}
                className="inline-flex items-center justify-center rounded-xl bg-[#FFD700] px-6 py-3.5 text-center text-sm font-black text-[#003366] shadow-lg shadow-black/20 transition hover:bg-[#ffdf33] sm:text-base"
              >
                {content.hero.primaryCta}
              </a>
              <a
                href={content.hero.secondaryHref}
                className="inline-flex items-center justify-center rounded-xl border-2 border-white/35 bg-white/10 px-6 py-3.5 text-center text-sm font-bold text-white backdrop-blur-sm transition hover:border-[#FFD700] hover:bg-white/15 sm:text-base"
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
                className="rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm sm:p-5"
              >
                <div className="text-3xl font-black tracking-tight text-[#FFD700] sm:text-4xl">
                  {kpi.value}
                </div>
                <p className="mt-1.5 text-xs font-semibold leading-snug text-blue-50 sm:text-sm">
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
          <span className="inline-block rounded-md bg-[#eaf2fb] border border-[#c9ddf4] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#004488]">
            {content.proof.badge}
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-[#003366] sm:text-4xl">
            {content.proof.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{content.proof.subtitle}</p>
        </div>

        {lang === 'vi' && content.proof.viSchools && content.proof.viTracks ? (
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {/* Block 1: Schools breakdown */}
            <div className="rounded-2xl border border-[#c9ddf4] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <h3 className="text-lg font-extrabold text-[#003366]">
                  Thống kê theo trường (34 học sinh 1590–1600)
                </h3>
                <span className="rounded-full bg-[#004488] px-3 py-1 text-xs font-extrabold text-[#FFD700]">
                  34 học sinh
                </span>
              </div>
              <div className="mt-5 space-y-4">
                {content.proof.viSchools.map((s) => (
                  <div key={s.name}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-bold text-[#003366]">{s.name}</span>
                      <span className="shrink-0 text-lg font-black text-[#004488]">{s.count}</span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#eaf2fb]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#004488] to-[#0066cc]"
                        style={{ width: `${Math.round((s.count / 11) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{s.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Block 2: 74% Non-English Track Breakdown */}
            <div className="rounded-2xl border border-[#c9ddf4] bg-white p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <h3 className="text-lg font-extrabold text-[#003366]">Giải mã 74% không phải Chuyên Anh</h3>
                  <span className="rounded-full bg-[#FFD700]/25 border border-[#FFD700] px-3 py-1 text-xs font-extrabold text-[#003366]">
                    25 / 34 bạn
                  </span>
                </div>
                <div className="mt-5 space-y-4">
                  {content.proof.viTracks.map((t) => (
                    <div key={t.name} className="rounded-xl border border-[#dbeafe] bg-[#eff6ff]/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#003366]">{t.name}</span>
                        <span className="text-sm font-black text-[#004488]">
                          {t.count} bạn ({Math.round((t.count / 34) * 100)}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-100">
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
              <p className="mt-5 rounded-xl bg-gradient-to-r from-[#004488] to-[#003366] border-l-4 border-[#FFD700] px-4 py-3 text-xs font-semibold leading-relaxed text-white">
                Digital SAT Reading & Writing là bài thi tư duy logic có cấu trúc — không phụ thuộc cảm tính
                bản ngữ. Học sinh khối Tự nhiên hoàn toàn có thể đạt 1590–1600 ngay từ lớp 10–11.
              </p>
            </div>
          </div>
        ) : (
          /* EN Mode: 3 Global Highlight Blocks (No VN specialized school chart) */
          <div className="mt-10 space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {content.proof.enHighlights?.map((item) => (
                <div key={item.title} className="rounded-2xl border border-[#c9ddf4] bg-white p-6 shadow-sm">
                  <span className="inline-block rounded-full bg-[#004488] px-3 py-1 text-xs font-extrabold text-[#FFD700]">
                    {item.stat}
                  </span>
                  <h3 className="mt-3 text-xl font-black text-[#003366]">{item.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#004488] to-[#003366] border-b-4 border-[#FFD700] p-6 text-white shadow-md sm:p-8">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#FFD700]">
                {content.proof.enAlumniTitle}
              </p>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {content.proof.enAlumni?.map((alum) => (
                  <div key={alum.name} className="rounded-xl border border-white/20 bg-white/10 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-base font-extrabold text-white">{alum.name}</strong>
                      <span className="shrink-0 rounded-md bg-[#FFD700] px-2 py-0.5 text-xs font-black text-[#003366]">
                        {alum.score}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-blue-100">{alum.achievement}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 3: FULL-NAME HALL OF FAME (34 STUDENTS) */}
      <section id="hall-of-fame" className="border-y border-[#dbeafe] bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-block rounded-md bg-[#eaf2fb] border border-[#c9ddf4] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#004488]">
                {content.hallOfFame.badge}
              </span>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-[#003366] sm:text-4xl">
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
                  className="w-full rounded-xl border border-[#c9ddf4] bg-[#f8fafc] py-2.5 pl-4 pr-10 text-sm text-[#003366] placeholder:text-slate-400 focus:border-[#004488] focus:bg-white focus:outline-none"
                />
                <svg
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#004488]/60"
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
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition sm:text-sm ${
                  scoreFilter === tab.key
                    ? 'bg-[#004488] text-white shadow-sm ring-2 ring-[#FFD700]/70'
                    : 'border border-[#c9ddf4] bg-[#eff6ff]/70 text-[#003366] hover:border-[#004488]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Student Grid */}
          {visibleStudents.length === 0 ? (
            <p className="mt-8 rounded-xl border border-dashed border-[#c9ddf4] p-8 text-center text-sm text-slate-500">
              {content.hallOfFame.emptyState}
            </p>
          ) : (
            <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleStudents.map((student) => (
                <article
                  key={student.id}
                  className="flex flex-col justify-between rounded-xl border border-[#dbeafe] bg-[#f8fafc] p-4 transition hover:border-[#004488] hover:bg-white hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[#004488]/60">
                        #{String(student.id).padStart(2, '0')}
                      </span>
                      <h3 className="truncate text-base font-extrabold text-[#003366]">{student.name}</h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-black tracking-wide ${
                        student.score === 1600
                          ? 'bg-[#004488] text-[#FFD700]'
                          : 'bg-[#eaf2fb] text-[#004488] border border-[#c9ddf4]'
                      }`}
                    >
                      {student.score}
                    </span>
                  </div>

                  <div className="mt-3 border-t border-slate-200/80 pt-2.5">
                    <span className="inline-block rounded bg-[#eaf2fb] px-2 py-0.5 text-[11px] font-bold text-[#004488]">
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
                className="inline-flex items-center gap-2 rounded-xl border-2 border-[#004488] bg-white px-6 py-3 text-sm font-extrabold text-[#004488] transition hover:bg-[#004488] hover:text-white"
              >
                {showAllStudents ? content.hallOfFame.collapseLabel : content.hallOfFame.showAllLabel}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: EDITORIAL SPOTLIGHT — BOOK "UNLOCK SAT 1600" */}
      <section id="book" className="relative overflow-hidden bg-[#eff6ff]/70 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#c9ddf4] bg-white p-6 shadow-[0_18px_45px_-20px_rgba(0,68,136,0.2)] sm:p-10 lg:p-14">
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
                <span className="inline-flex items-center gap-2 rounded-md bg-[#004488] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#FFD700]">
                  {content.bookSpotlight.badge}
                </span>

                <h2 className="mt-3 text-3xl font-black tracking-tight text-[#003366] sm:text-4xl">
                  {content.bookSpotlight.headline}
                </h2>

                <p className="mt-2 text-base font-bold text-[#004488] sm:text-lg">
                  {content.bookSpotlight.subtitle}
                </p>

                <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {content.bookSpotlight.description}
                </p>

                <ul className="mt-6 space-y-3.5">
                  {content.bookSpotlight.bullets.map((bullet) => (
                    <li key={bullet.title} className="flex items-start gap-3">
                      <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#004488] text-[#FFD700]">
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
                        <strong className="font-extrabold text-[#003366]">{bullet.title}</strong>{' '}
                        {bullet.detail}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Academic Highlight Box — Signature Gold Left Border */}
                <div className="mt-7 rounded-r-2xl border-l-4 border-[#FFD700] bg-[#eff6ff] p-5 border-y border-r border-blue-100">
                  <p className="text-[11px] font-black uppercase tracking-[0.16em] text-[#004488]">
                    {content.bookSpotlight.academicHighlight.label}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {content.bookSpotlight.academicHighlight.content}
                  </p>
                  {content.bookSpotlight.academicHighlight.verifiedQuote && (
                    <blockquote className="mt-3 border-t border-blue-200 pt-3 italic text-sm font-medium text-[#003366]">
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
          <span className="inline-block rounded-md bg-[#eaf2fb] border border-[#c9ddf4] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#004488]">
            {content.ecosystem.badge}
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight text-[#003366] sm:text-4xl">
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
              className="flex flex-col rounded-2xl border border-[#c9ddf4] bg-white p-6 shadow-sm transition hover:border-[#004488] hover:shadow-md"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#004488] text-sm font-black text-[#FFD700]">
                {pillar.index}
              </span>
              <h3 className="mt-4 text-base font-extrabold leading-snug text-[#003366]">{pillar.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{pillar.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 6: PROGRAMS & TUITION (VI vs EN) */}
      {lang === 'vi' && items.length > 0 && (
        <section aria-label="Thông tin lớp học" className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            {items.map((block, i) => (
              <article key={i} className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
                <div className="mb-4 h-1 w-10 rounded bg-[#FFD700]" />
                <h3 className="text-xl font-bold text-[#003366]">{block.title}</h3>
                <p className="mt-2 whitespace-pre-line leading-7 text-slate-700">{block.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      <section id="programs" className="border-y border-[#dbeafe] bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-block rounded-md bg-[#eaf2fb] border border-[#c9ddf4] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#004488]">
              {content.programs.badge}
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight text-[#003366] sm:text-4xl">
              {content.programs.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {content.programs.subtitle}
            </p>
          </div>

          {lang === 'vi' && content.programs.viClass ? (
            <div className="mt-10 overflow-hidden rounded-3xl bg-gradient-to-br from-[#004488] to-[#003366] border-b-4 border-[#FFD700] p-6 text-white shadow-xl sm:p-10">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-8">
                  <span className="inline-block rounded-full bg-[#FFD700] px-3.5 py-1 text-xs font-black uppercase tracking-wider text-[#003366]">
                    {content.programs.viClass.tag}
                  </span>
                  <h3 className="mt-4 text-2xl font-black text-white sm:text-3xl">
                    {content.programs.viClass.name}
                  </h3>
                  <p className="mt-2 text-sm font-bold text-[#FFD700]">{content.programs.viClass.schedule}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-blue-100">
                    <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-semibold">
                      {content.programs.viClass.format}
                    </span>
                    <span className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 font-semibold">
                      {content.programs.viClass.teacher}
                    </span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-blue-50">
                    {content.programs.viClass.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#FFD700]" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-sm lg:col-span-4">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFD700]">
                    {content.programs.viClass.hotlineLabel}
                  </p>
                  <a
                    href={content.programs.viClass.hotlineHref}
                    className="mt-1 block text-3xl font-black text-white hover:text-[#FFD700]"
                  >
                    {content.programs.viClass.hotlineDisplay}
                  </a>
                  <a
                    href="#register"
                    className="mt-5 block w-full rounded-xl bg-[#FFD700] px-5 py-3.5 text-center text-sm font-black text-[#003366] shadow-md transition hover:bg-[#ffdf33]"
                  >
                    {content.programs.viClass.primaryCta}
                  </a>
                </div>
              </div>
            </div>
          ) : (
            content.programs.enPricing && (
              <div className="mt-8">
                <p className="rounded-xl border border-[#c9ddf4] bg-[#eff6ff] px-5 py-4 text-sm font-medium leading-relaxed text-[#003366]">
                  {content.programs.enPricing.transparencyNote}
                </p>

                <div className="mt-7 grid gap-6 lg:grid-cols-3">
                  {content.programs.enPricing.packages.map((pkg) => (
                    <article
                      key={pkg.name}
                      className={`relative flex flex-col justify-between rounded-2xl p-6 transition ${
                        pkg.featured
                          ? 'border-2 border-[#FFD700] bg-gradient-to-br from-[#004488] to-[#003366] text-white shadow-xl'
                          : 'border border-[#c9ddf4] bg-[#f8fafc] text-[#003366] shadow-sm'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-2xl font-black">{pkg.name}</h3>
                          {pkg.badge && (
                            <span className="rounded-full bg-[#FFD700] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#003366]">
                              {pkg.badge}
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1 text-xs font-bold uppercase tracking-wider ${
                            pkg.featured ? 'text-[#FFD700]' : 'text-[#004488]'
                          }`}
                        >
                          {pkg.sessions}
                        </p>

                        <div className="mt-5 border-y border-current/15 py-4">
                          <div className="text-4xl font-black">{pkg.price}</div>
                          <p
                            className={`mt-1 text-xs font-semibold ${
                              pkg.featured ? 'text-blue-100' : 'text-slate-600'
                            }`}
                          >
                            {pkg.perSession}
                          </p>
                        </div>

                        <p
                          className={`mt-4 text-sm leading-relaxed ${
                            pkg.featured ? 'text-blue-100' : 'text-slate-600'
                          }`}
                        >
                          {pkg.idealFor}
                        </p>

                        <ul className="mt-5 space-y-2.5 text-sm">
                          {pkg.highlights.map((h) => (
                            <li key={h} className="flex items-start gap-2.5">
                              <span
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                  pkg.featured ? 'bg-[#FFD700]' : 'bg-[#004488]'
                                }`}
                              />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <a
                        href="#register"
                        className={`mt-7 block w-full rounded-xl px-4 py-3 text-center text-sm font-black transition ${
                          pkg.featured
                            ? 'bg-[#FFD700] text-[#003366] hover:bg-[#ffdf33]'
                            : 'bg-[#004488] text-white hover:bg-[#003366]'
                        }`}
                      >
                        {content.programs.enPricing?.ctaLabel}
                      </a>
                    </article>
                  ))}
                </div>

                <p className="mt-6 text-center text-sm font-semibold text-slate-600">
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
            <span className="inline-block rounded-md bg-[#eaf2fb] border border-[#c9ddf4] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] text-[#004488]">
              {content.register.badge}
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight text-[#003366] sm:text-4xl">
              {content.register.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {content.register.subtitle}
            </p>

            <div className="mt-6 rounded-2xl border border-[#c9ddf4] bg-white p-5 shadow-sm">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#004488]">
                {content.register.contactTitle}
              </p>
              <a
                href={content.register.contactHref}
                target={lang === 'en' ? '_blank' : undefined}
                rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                className="mt-1 inline-flex items-center gap-2 text-2xl font-black text-[#003366] hover:text-[#004488]"
              >
                {content.register.contactValue}
              </a>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{content.register.contactNote}</p>
            </div>

            <div className="mt-5">
              <Link
                href="/diagnostic"
                className="inline-flex items-center text-sm font-extrabold text-[#004488] underline decoration-[#FFD700] decoration-2 underline-offset-4 hover:text-[#003366]"
              >
                {content.register.directDiagnosticLabel}
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-[#c9ddf4] bg-white p-6 shadow-md sm:p-8 lg:col-span-7">
            {formSubmitted ? (
              <div className="space-y-4 py-4">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <svg
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-2xl font-black text-[#003366]">{content.register.successTitle}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{content.register.successBody}</p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/diagnostic"
                    className="rounded-xl bg-[#004488] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#003366]"
                  >
                    {content.register.openDiagnosticCta}
                  </Link>
                  <a
                    href={content.register.contactHref}
                    target={lang === 'en' ? '_blank' : undefined}
                    rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                    className="rounded-xl border border-[#c9ddf4] px-5 py-3 text-sm font-bold text-[#003366] hover:bg-[#eff6ff]"
                  >
                    {content.register.contactValue}
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-[#003366]">
                      {content.register.fields.name} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder={content.register.fields.namePlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#c9ddf4] px-3.5 py-2.5 text-sm text-[#003366] focus:border-[#004488] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-[#003366]">
                      {content.register.fields.contact} *
                    </label>
                    <input
                      type="text"
                      required
                      value={formContact}
                      onChange={(e) => setFormContact(e.target.value)}
                      placeholder={content.register.fields.contactPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#c9ddf4] px-3.5 py-2.5 text-sm text-[#003366] focus:border-[#004488] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-[#003366]">
                      {content.register.fields.third}
                    </label>
                    <input
                      type="text"
                      value={formThird}
                      onChange={(e) => setFormThird(e.target.value)}
                      placeholder={content.register.fields.thirdPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#c9ddf4] px-3.5 py-2.5 text-sm text-[#003366] focus:border-[#004488] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-[#003366]">
                      {content.register.fields.fourth}
                    </label>
                    <input
                      type="text"
                      value={formFourth}
                      onChange={(e) => setFormFourth(e.target.value)}
                      placeholder={content.register.fields.fourthPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#c9ddf4] px-3.5 py-2.5 text-sm text-[#003366] focus:border-[#004488] focus:outline-none"
                    />
                  </div>
                </div>

                {lang === 'en' && content.register.fields.fifth && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wide text-[#003366]">
                      {content.register.fields.fifth}
                    </label>
                    <input
                      type="text"
                      value={formFifth}
                      onChange={(e) => setFormFifth(e.target.value)}
                      placeholder={content.register.fields.fifthPlaceholder}
                      className="mt-1.5 w-full rounded-xl border border-[#c9ddf4] px-3.5 py-2.5 text-sm text-[#003366] focus:border-[#004488] focus:outline-none"
                    />
                  </div>
                )}

                {lang === 'en' && content.register.fields.checkboxLabel && (
                  <label className="flex items-start gap-3 rounded-xl border border-[#FFD700] bg-[#eff6ff] p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enAgreed}
                      onChange={(e) => setEnAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#004488]"
                      required
                    />
                    <span className="text-xs leading-relaxed text-[#003366]">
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
                  disabled={sending || edit}
                  className="w-full rounded-xl bg-[#004488] px-6 py-3.5 text-sm font-black text-white shadow-md transition hover:bg-[#003366] sm:text-base"
                >
                  {sending ? (lang === 'vi' ? 'Đang gửi…' : 'Sending…') : content.register.submitLabel}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* PRESERVED ADMIN DRAG-AND-DROP BLOCK EDITOR (ONLY WHEN edit === true ON /admin/landing) */}
      {edit && (
        <section className="border-t-2 border-dashed border-[#FFD700] bg-blue-50/50 py-10">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-lg font-extrabold text-[#003366]">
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
                  <strong className="text-[#004488]">0{i + 1}</strong>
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
                  setAdminMsg(r.ok ? 'Đã cập nhật trang chủ.' : 'Kiểm tra tiêu đề và nội dung từng khối.');
                }}
              >
                Lưu trang chủ
              </button>
              {adminMsg && <span className="text-sm font-semibold text-[#003366]">{adminMsg}</span>}
            </div>
          </div>
        </section>
      )}

      {/* FOOTER — EXACT WEBTEST NAVY & GOLD ACCENT + OFFICIAL LOGO */}
      <footer className="bg-gradient-to-r from-[#003366] to-[#002855] text-blue-100 border-t-4 border-[#FFD700]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid gap-8 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <img
                src="/logo-ducan.png"
                alt={content.footer.brand}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-[#FFD700] bg-white"
              />
              <div>
                <strong className="text-base font-black tracking-wide text-white">
                  {content.footer.brand}
                </strong>
                <p className="mt-1.5 text-sm leading-relaxed text-blue-200/85">{content.footer.tagline}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFD700]">
                {content.footer.lmsLinksTitle}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {content.footer.lmsLinks.map((lnk) => (
                  <li key={lnk.href}>
                    <Link href={lnk.href} className="hover:text-[#FFD700] transition">
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#FFD700]">
                {content.footer.contactTitle}
              </p>
              <a
                href={content.footer.contactHref}
                target={lang === 'en' ? '_blank' : undefined}
                rel={lang === 'en' ? 'noopener noreferrer' : undefined}
                className="mt-3 inline-block text-sm font-bold text-white hover:text-[#FFD700]"
              >
                {content.footer.contactDisplay}
              </a>
            </div>
          </div>

          <div className="mt-10 border-t border-white/15 pt-6 text-xs text-blue-200/70">
            {content.footer.copyright}
          </div>
        </div>
      </footer>
    </div>
  );
}
