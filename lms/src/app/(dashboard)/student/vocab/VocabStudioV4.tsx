// @ts-nocheck
'use client';
import React, { useState, useEffect, useRef } from 'react';
import {
  Search, BookOpen, MessageCircle, Star, CheckCircle, XCircle, Brain,
  RefreshCw, Sparkles, ExternalLink, History, ArrowRight, Calendar, Trophy,
  FileSpreadsheet, Flame, Volume2, Layers, X, ChevronRight, ChevronLeft, Target,
  Medal, Crown, Zap, Map as MapIcon, Lightbulb, User, Home, Book, Gift, Quote, Clock, Timer,
  Settings, AlertTriangle, List, Trash2, Square, PenTool, Send, ClipboardCheck,
  Globe, GraduationCap, ThumbsUp, ThumbsDown, MinusCircle, ShieldAlert, Check,
  Download, FileText, Printer, Copy, Link as LinkIcon, Upload, Headphones, Keyboard, Filter, Award
} from 'lucide-react';

/**
 * ============================================================================
 * SAT THỦ KHOA ĐỨC AN (20 ĐIỂM 1600 SAT) - AI VOCABULARY STUDIO (V4 COMPLETE)
 * ============================================================================
 * Nâng cấp toàn diện cho lớp luyện thi Digital SAT:
 * 1. Lõi AI Gemini 3 Flash Preview + Fallback Gemini 2.5 Flash (chia lô 4 từ & Retry Backoff).
 * 2. Quiz Tháp Kiến Thức V2 chống làm mò (Nghĩa trong ngữ cảnh • Tình huống • Bẫy dùng từ SAT, xáo trộn A/B/C/D).
 * 3. Nhãn Sắc thái từ (Connotation +/-/0) & Cảnh báo Bẫy SAT (Confusable Words).
 * 4. Mini-Test tổng hợp sau Bulk Search + Luyện đặt câu Active Recall AI chấm điểm.
 * 5. Tích hợp trọn bộ Lộ trình Level Core (từ Buổi 1) & Level B chuẩn Vocabulary.com + Đồng bộ Google Sheet.
 * 6. An toàn tuyệt đối trên trình duyệt điện thoại (Zalo/Messenger) với safeStorage & ErrorBoundary.
 */

// --- CONSTANTS & CONFIGURATION ---
const GEMINI_MODELS = [
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-2.5-flash-preview-09-2025"
];

const DEFAULT_SHARE_URL = "https://share.gemini.google/I01a5kiLLkKk";
const DEFAULT_SHEET_URL = "https://docs.google.com/spreadsheets/d/1s3F191v_VcuCh5E4lOAn9GPtgsXfuNm44PofbYiLfjE/edit?usp=sharing";

// --- HELPER: MÃ MỞ NHANH BUỔI HỌC CHO LINK CHIA SẺ GEMINI (VD: CORE-01, B-03, C-05, D-12) ---
const getDeckShortCode = (deck) => {
  if (!deck) return '';
  const num = String(deck.sessionNumber || 1).padStart(2, '0');
  return `${deck.level}-${num}`;
};

const findDeckByQuickCode = (rawInput, curriculum) => {
  const cleaned = String(rawInput || '').trim().toUpperCase().replace(/\s+/g, '');
  const match = cleaned.match(/^(CORE|B|C|D)[-_:V]?0?(\d{1,2})$/);
  if (!match) return null;
  const lvl = match[1];
  const sessionNum = parseInt(match[2], 10);
  return curriculum.find((d) => d.level === lvl && d.sessionNumber === sessionNum) || null;
};

const DAILY_WORDS = [
  "Serendipity", "Ephemeral", "Ubiquitous", "Pragmatic", "Magnanimous",
  "Esoteric", "Cacophony", "Ennui", "Languid", "Fastidious", "Alacrity", "Benevolent",
  "Gregarious", "Iconoclast", "Docile", "Disparate", "Chicanery"
];

const QUOTES = [
  { text: "The roots of education are bitter, but the fruit is sweet.", author: "Aristotle" },
  { text: "Education is the passport to the future.", author: "Malcolm X" },
  { text: "Thiên tài chỉ là 1% cảm hứng, 99% là mồ hôi.", author: "Thomas Edison" },
  { text: "Sự học như con thuyền đi trên dòng nước ngược, không tiến ắt phải lùi.", author: "Cổ nhân" },
  { text: "Don't let what you cannot do interfere with what you can do.", author: "John Wooden" }
];

const MOCK_LEADERBOARD = [
  { name: "Nguyễn Minh Anh", xp: 15200, id: "u1" },
  { name: "Trần Gia Bảo", xp: 12500, id: "u2" },
  { name: "Lê Hoàng Nam", xp: 9800, id: "u3" },
  { name: "Phạm Khánh Linh", xp: 5200, id: "u4" }
];

const DAILY_GOAL = 5;

const RANKS = [
  { level: 1, title: "Học Viên Mới", minXP: 0 },
  { level: 5, title: "Sĩ Tử Chăm Chỉ", minXP: 500 },
  { level: 10, title: "Chiến Binh SAT", minXP: 1500 },
  { level: 20, title: "Cao Thủ Từ Vựng", minXP: 4000 },
  { level: 50, title: "SAT Thủ Khoa", minXP: 10000 }
];

const XP_REWARDS = {
  SEARCH: 15,
  QUIZ_EASY: 10,
  QUIZ_MEDIUM: 20,
  QUIZ_HARD: 30,
  TOWER_COMPLETE_BONUS: 15,
  DAILY_GOAL_MET: 100,
  FLASHCARD_REVIEW: 5,
  DAILY_LOGIN: 50,
  SPEED_REVIEW_CORRECT: 20,
  SENTENCE_PASS: 20,
  MINITEST_PER_CORRECT: 15,
  READING_PASSAGE_CORRECT: 20,
  DICTATION_CORRECT: 15
};

const LEVEL_D_QUICK_LINKS = [
  { title: "1. Freakonomics", note: "6 lists / 95 từ (Buổi 1–2)", url: "https://www.vocabulary.com/lists/3ps6caxd/freakonomics" },
  { title: "2. The World Is Flat", note: "5 lists / 200 từ (Buổi 3–7)", url: "https://www.vocabulary.com/lists/ah3kpzte/world-is-flat" },
  { title: "3. Class Matters", note: "3 lists / 120 từ (Buổi 8–10)", url: "https://www.vocabulary.com/lists/47bbq27v/class-matters" },
  { title: "4. My Life with the Chimpanzees", note: "4 lists / 95 từ (Buổi 11–12)", url: "https://www.vocabulary.com/lists/2eozgdrf/my-life-with-the-chimpanzees" },
  { title: "5. The Boy Who Harnessed the Wind", note: "5 lists / 200 từ (Buổi 13–17)", url: "https://www.vocabulary.com/lists/vm6eeu7i/boy-who-harnessed-the-wind" },
  { title: "6. myPerspectives: Grade 12", note: "10 lists / 201 từ (Buổi 18–20)", url: "https://www.vocabulary.com/lists/cf4vsagz/myperspectives-grade-12" }
];

const SHEET_QUICK_TABS = [
  "Từ vựng đã thi", "Literature", "Biology", "Chemistry", "Physics",
  "Space Science (Astronomy)", "IT", "History", "Political and Philosophical",
  "Economics", "Psychology", "Fine Arts", "Geography"
];

// --- THÔNG TIN HIỂN THỊ RÕ RÀNG 4 KHÓA HỌC: LEVEL CORE, LEVEL B, LEVEL C, LEVEL D ---
const COURSE_LEVEL_META = {
  CORE: {
    id: 'CORE',
    name: 'Level Core',
    shortName: 'Level Core',
    subtitle: 'Nền tảng SAT (20 buổi)',
    desc: 'Math • Language of the Test • Grade 10 & 11 • Archaic English',
    badgeClass: 'bg-blue-100 text-[#004488] border-blue-300',
    activeCardClass: 'bg-[#004488] text-white border-[#004488] shadow-md',
    idleCardClass: 'bg-white text-[#004488] border-blue-200 hover:border-[#004488] hover:bg-blue-50/60',
    accentText: 'text-amber-300',
    bannerClass: 'from-[#004488] to-blue-700'
  },
  B: {
    id: 'B',
    name: 'Level B',
    shortName: 'Level B',
    subtitle: 'Sắc thái & Đa nghĩa (20 buổi)',
    desc: 'Words to Capture Tone • Multiple-Meaning • Grade 12 • Đã thi SAT',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-300',
    activeCardClass: 'bg-teal-700 text-white border-teal-700 shadow-md',
    idleCardClass: 'bg-white text-teal-800 border-teal-200 hover:border-teal-600 hover:bg-teal-50/60',
    accentText: 'text-amber-200',
    bannerClass: 'from-teal-700 to-emerald-600'
  },
  C: {
    id: 'C',
    name: 'Level C',
    shortName: 'Level C',
    subtitle: '300 Từ khó & Chuyên ngành (20 buổi)',
    desc: '300 Most Difficult SAT • KHTN • KHXH • Nhân văn • Tự lọc đề',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    activeCardClass: 'bg-indigo-700 text-white border-indigo-700 shadow-md',
    idleCardClass: 'bg-white text-indigo-800 border-indigo-200 hover:border-indigo-600 hover:bg-indigo-50/60',
    accentText: 'text-amber-200',
    bannerClass: 'from-indigo-700 to-violet-600'
  },
  D: {
    id: 'D',
    name: 'Level D',
    shortName: 'Level D',
    subtitle: 'Nâng cao 1500–1600 (20 buổi)',
    desc: 'Freakonomics • World Is Flat • Class Matters • myPerspectives G12',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    activeCardClass: 'bg-amber-600 text-white border-amber-600 shadow-md',
    idleCardClass: 'bg-white text-amber-900 border-amber-200 hover:border-amber-500 hover:bg-amber-50/70',
    accentText: 'text-yellow-100',
    bannerClass: 'from-amber-600 to-orange-600'
  }
};

// --- CẤU HÌNH ĐÁNH DẤU MỨC ĐỘ THUỘC (SRS) ---
const SRS_LEVELS = {
  hard: {
    id: 'hard',
    label: 'Hay quên',
    shortLabel: 'Hay quên',
    dotClass: 'bg-rose-500',
    pillActive: 'bg-rose-500 text-white border-rose-400 shadow-sm',
    pillIdle: 'bg-white/10 text-rose-200 border-white/20 hover:bg-rose-500/30',
    lightBadge: 'bg-rose-50 text-rose-700 border-rose-200'
  },
  learning: {
    id: 'learning',
    label: 'Đang nhớ',
    shortLabel: 'Đang nhớ',
    dotClass: 'bg-amber-400',
    pillActive: 'bg-amber-400 text-[#004488] border-amber-300 shadow-sm',
    pillIdle: 'bg-white/10 text-amber-200 border-white/20 hover:bg-amber-400/30',
    lightBadge: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  mastered: {
    id: 'mastered',
    label: 'Đã thuộc',
    shortLabel: 'Đã thuộc',
    dotClass: 'bg-emerald-500',
    pillActive: 'bg-emerald-500 text-white border-emerald-400 shadow-sm',
    pillIdle: 'bg-white/10 text-emerald-200 border-white/20 hover:bg-emerald-500/30',
    lightBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
};

// --- HELPER: TẠO PHIẾU IN PDF / WORKSHEET (BẢN HỌC SINH & BẢN GIÁO VIÊN) ---
const buildWorksheetHtml = (items, mode = 'student', title = 'Phiếu Từ Vựng Digital SAT') => {
  const isTeacher = mode === 'teacher';
  const dateStr = new Date().toLocaleDateString('vi-VN');
  const safeEsc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const rowsHtml = items
    .map((item, idx) => {
      const conn =
        item.connotation === 'positive'
          ? 'Tích cực (+)'
          : item.connotation === 'negative'
            ? 'Tiêu cực (-)'
            : 'Trung tính (0)';
      const syns = Array.isArray(item.synonyms) && item.synonyms.length > 0 ? item.synonyms.join(', ') : '—';
      const ex = item.examples?.[0]?.text || '';
      if (!isTeacher) {
        return `
          <tr>
            <td style="text-align:center;font-weight:700;">${idx + 1}</td>
            <td>
              <div style="font-weight:700;font-size:14px;color:#004488;">${safeEsc(item.word)}</div>
              <div style="font-size:11px;color:#64748b;">${safeEsc(item.type)} • ${safeEsc(item.phonetic)}</div>
            </td>
            <td style="text-align:center;font-size:11px;color:#94a3b8;">[ + ] &nbsp; [ - ] &nbsp; [ 0 ]</td>
            <td style="height:44px;"></td>
            <td style="height:44px;"></td>
          </tr>`;
      }
      return `
        <tr>
          <td style="text-align:center;font-weight:700;">${idx + 1}</td>
          <td>
            <div style="font-weight:700;font-size:14px;color:#004488;">${safeEsc(item.word)}</div>
            <div style="font-size:11px;color:#475569;">${safeEsc(item.type)} • ${safeEsc(item.phonetic)}</div>
          </td>
          <td style="text-align:center;font-size:11px;font-weight:700;">${safeEsc(conn)}</td>
          <td>
            <div style="font-weight:700;color:#0f172a;">${safeEsc(item.vietnamese)}</div>
            ${item.meaning_en ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${safeEsc(item.meaning_en)}</div>` : ''}
            <div style="font-size:11px;color:#047857;margin-top:2px;"><b>Syn:</b> ${safeEsc(syns)}</div>
          </td>
          <td style="font-size:11px;font-style:italic;color:#334155;">${safeEsc(ex || item.blurb)}</td>
        </tr>`;
    })
    .join('');

  const quizBlocks = items
    .filter((it) => it.quizzes && it.quizzes.length > 0)
    .slice(0, 8)
    .map((it, idx) => {
      const q = it.quizzes[0];
      const opts = (q.options || [])
        .map((opt, oIdx) => {
          const letter = ['A', 'B', 'C', 'D'][oIdx] || String(oIdx + 1);
          const isAns = isTeacher && opt.trim().toLowerCase() === String(q.answer || '').trim().toLowerCase();
          return `<div style="margin:3px 0;${isAns ? 'color:#047857;font-weight:700;' : ''}">${letter}. ${safeEsc(opt)} ${isAns ? '✓' : ''}</div>`;
        })
        .join('');
      return `
        <div style="margin-bottom:14px;page-break-inside:avoid;border-left:3px solid #004488;padding-left:10px;">
          <div style="font-weight:700;margin-bottom:4px;">Câu ${idx + 1} (${safeEsc(it.word)}): ${safeEsc(q.question)}</div>
          <div style="margin-left:8px;">${opts}</div>
          ${isTeacher ? `<div style="margin-top:4px;font-size:11px;background:#f0fdf4;padding:6px 8px;border-radius:6px;color:#166534;"><b>Giải thích:</b> ${safeEsc(q.explanation)}</div>` : ''}
        </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${safeEsc(title)} - ${isTeacher ? 'Bản Giáo Viên' : 'Bản Học Sinh'}</title>
  <style>
    @page { margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 24px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #004488; padding-bottom: 10px; margin-bottom: 16px; }
    .brand { font-size: 18px; font-weight: 800; color: #004488; text-transform: uppercase; }
    .sub { font-size: 12px; color: #b45309; font-weight: 700; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; background: ${isTeacher ? '#dcfce7' : '#dbeafe'}; color: ${isTeacher ? '#166534' : '#004488'}; }
    .meta { display: flex; gap: 16px; font-size: 12px; margin-bottom: 14px; background: #f8fafc; padding: 8px 12px; border-radius: 8px; border: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
    th { background: #004488; color: #fff; padding: 8px 6px; text-align: left; font-size: 11px; text-transform: uppercase; }
    td { border: 1px solid #cbd5e1; padding: 7px 6px; vertical-align: top; word-break: break-word; }
    tr:nth-child(even) td { background: #f8fafc; }
    .print-bar { margin-bottom: 16px; text-align: right; }
    .btn { background: #004488; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
    @media print { .print-bar { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="btn" onclick="window.print()">In phiếu / Lưu PDF (Ctrl + P)</button>
  </div>
  <div class="header">
    <div>
      <div class="brand">SAT THỦ KHOA ĐỨC AN</div>
      <div class="sub">20 điểm 1600 SAT • ${safeEsc(title)}</div>
    </div>
    <div style="text-align:right;">
      <span class="badge">${isTeacher ? 'BẢN GIÁO VIÊN (CÓ ĐÁP ÁN)' : 'PHIẾU BÀI TẬP HỌC SINH'}</span>
      <div style="font-size:11px;color:#64748b;margin-top:4px;">Ngày xuất: ${dateStr} • ${items.length} từ</div>
    </div>
  </div>
  ${!isTeacher ? `<div class="meta"><span><b>Họ và tên:</b> ..................................................</span><span><b>Lớp:</b> Core / B / C / D</span><span><b>Điểm:</b> ......../........</span></div>` : ''}
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">STT</th>
        <th style="width:155px;">Từ vựng & IPA</th>
        <th style="width:95px;text-align:center;">Sắc thái</th>
        <th>${isTeacher ? 'Nghĩa SAT & Từ đồng nghĩa' : 'Nghĩa tiếng Việt (Tự điền)'}</th>
        <th>${isTeacher ? 'Ví dụ Digital SAT' : 'Đặt câu ví dụ / Ghi chú'}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  ${quizBlocks ? `<h3 style="color:#004488;border-bottom:2px solid #fbbf24;padding-bottom:4px;">PHẦN II: MINI-TEST THỰC CHIẾN DIGITAL SAT</h3>${quizBlocks}` : ''}
</body>
</html>`;
};

// --- BỘ TẠO FILE EXCEL (.XLSX) THUẦN JAVASCRIPT (KHÔNG LỖI FONT / KHÔNG LỖI NGÔN NGỮ EXCEL) ---
const XLSX_CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

const computeCrc32 = (bytes) => {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = XLSX_CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const escapeXmlText = (val) =>
  String(val ?? '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const indexToExcelCol = (idx) => {
  let n = idx + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
};

const sanitizeFilename = (name, fallback = 'SAT_Thu_Khoa_Vocab') => {
  const cleaned = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
  return cleaned || fallback;
};

const createZipUint8Array = (files) => {
  const encoder = new TextEncoder();
  const prepared = files.map((file) => {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = computeCrc32(dataBytes);
    return { nameBytes, dataBytes, crc };
  });

  let localTotal = 0;
  let cdTotal = 0;
  prepared.forEach((p) => {
    localTotal += 30 + p.nameBytes.length + p.dataBytes.length;
    cdTotal += 46 + p.nameBytes.length;
  });

  const out = new Uint8Array(localTotal + cdTotal + 22);
  const view = new DataView(out.buffer);
  const offsets = [];
  let pos = 0;

  // 1. Local file headers + file payloads (Store method = 0, UTF-8 flag = 0x0800)
  prepared.forEach((p) => {
    offsets.push(pos);
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 0x0800, true);
    view.setUint16(pos + 8, 0, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, 0x5421, true);
    view.setUint32(pos + 14, p.crc, true);
    view.setUint32(pos + 18, p.dataBytes.length, true);
    view.setUint32(pos + 22, p.dataBytes.length, true);
    view.setUint16(pos + 26, p.nameBytes.length, true);
    view.setUint16(pos + 28, 0, true);
    pos += 30;
    out.set(p.nameBytes, pos);
    pos += p.nameBytes.length;
    out.set(p.dataBytes, pos);
    pos += p.dataBytes.length;
  });

  // 2. Central directory headers
  const cdOffset = pos;
  prepared.forEach((p, idx) => {
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 20, true);
    view.setUint16(pos + 8, 0x0800, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, 0, true);
    view.setUint16(pos + 14, 0x5421, true);
    view.setUint32(pos + 16, p.crc, true);
    view.setUint32(pos + 20, p.dataBytes.length, true);
    view.setUint32(pos + 24, p.dataBytes.length, true);
    view.setUint16(pos + 28, p.nameBytes.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, offsets[idx], true);
    pos += 46;
    out.set(p.nameBytes, pos);
    pos += p.nameBytes.length;
  });

  // 3. End of central directory record
  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, prepared.length, true);
  view.setUint16(pos + 10, prepared.length, true);
  view.setUint32(pos + 12, cdTotal, true);
  view.setUint32(pos + 16, cdOffset, true);
  view.setUint16(pos + 20, 0, true);

  return out;
};

const buildNativeXlsxBlob = (headers, rows, colWidths, sheetName = 'SAT Vocab') => {
  const NS_CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
  const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const NS_DOC_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const TYPE_OFFICE_DOC = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument';
  const TYPE_WORKSHEET = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet';
  const TYPE_STYLES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles';

  const contentTypesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="' + NS_CT + '">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '</Types>'
  ].join('');

  const rootRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="' + NS_PKG_REL + '">',
    '<Relationship Id="rId1" Type="' + TYPE_OFFICE_DOC + '" Target="xl/workbook.xml"/>',
    '</Relationships>'
  ].join('');

  const safeSheetName = escapeXmlText(String(sheetName).replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'SAT Vocab');

  const workbookXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="' + NS_MAIN + '" xmlns:r="' + NS_DOC_REL + '">',
    '<sheets>',
    '<sheet name="' + safeSheetName + '" sheetId="1" r:id="rId1"/>',
    '</sheets>',
    '</workbook>'
  ].join('');

  const workbookRelsXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="' + NS_PKG_REL + '">',
    '<Relationship Id="rId1" Type="' + TYPE_WORKSHEET + '" Target="worksheets/sheet1.xml"/>',
    '<Relationship Id="rId2" Type="' + TYPE_STYLES + '" Target="styles.xml"/>',
    '</Relationships>'
  ].join('');

  // Style 0: default | Style 1: Header (#004488, bold white) | Style 2: Body even | Style 3: Body odd (#F8FAFC)
  const stylesXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="' + NS_MAIN + '">',
    '<fonts count="2">',
    '<font><sz val="11"/><color rgb="FF1E293B"/><name val="Calibri"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>',
    '</fonts>',
    '<fills count="4">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF004488"/><bgColor indexed="64"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>',
    '</fills>',
    '<borders count="2">',
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
    '<border>',
    '<left style="thin"><color rgb="FFCBD5E1"/></left>',
    '<right style="thin"><color rgb="FFCBD5E1"/></right>',
    '<top style="thin"><color rgb="FFCBD5E1"/></top>',
    '<bottom style="thin"><color rgb="FFCBD5E1"/></bottom>',
    '<diagonal/>',
    '</border>',
    '</borders>',
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
    '<cellXfs count="4">',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
    '</cellXfs>',
    '</styleSheet>'
  ].join('');

  const colsXml = [
    '<cols>',
    ...colWidths.map((w, idx) => '<col min="' + (idx + 1) + '" max="' + (idx + 1) + '" width="' + w + '" customWidth="1"/>'),
    '</cols>'
  ].join('');

  const headerCells = headers
    .map((h, cIdx) => {
      const ref = indexToExcelCol(cIdx) + '1';
      return '<c r="' + ref + '" s="1" t="inlineStr"><is><t xml:space="preserve">' + escapeXmlText(h) + '</t></is></c>';
    })
    .join('');

  const bodyRowsXml = rows
    .map((row, rIdx) => {
      const excelRowNum = rIdx + 2;
      const styleIdx = rIdx % 2 === 0 ? 2 : 3;
      const cells = row
        .map((cell, cIdx) => {
          const ref = indexToExcelCol(cIdx) + excelRowNum;
          if (typeof cell === 'number' && Number.isFinite(cell)) {
            return '<c r="' + ref + '" s="' + styleIdx + '" t="n"><v>' + cell + '</v></c>';
          }
          return '<c r="' + ref + '" s="' + styleIdx + '" t="inlineStr"><is><t xml:space="preserve">' + escapeXmlText(cell) + '</t></is></c>';
        })
        .join('');
      return '<row r="' + excelRowNum + '">' + cells + '</row>';
    })
    .join('');

  const lastCol = indexToExcelCol(Math.max(0, headers.length - 1));
  const lastRow = rows.length + 1;

  const sheetXml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="' + NS_MAIN + '">',
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>',
    '<sheetFormatPr defaultRowHeight="20"/>',
    colsXml,
    '<sheetData>',
    '<row r="1" ht="26" customHeight="1">' + headerCells + '</row>',
    bodyRowsXml,
    '</sheetData>',
    '<autoFilter ref="A1:' + lastCol + lastRow + '"/>',
    '</worksheet>'
  ].join('');

  const zipBytes = createZipUint8Array([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
  ]);

  return new Blob([zipBytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
};

// --- HELPER: CHỐNG TRÙNG LẶP TỪ TRONG CÙNG 1 BUỔI (CASE-INSENSITIVE) ---
const dedupeWords = (list) => {
  const seen = new Set();
  const out = [];
  for (const w of list) {
    const clean = String(w || "").trim().toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
};

// --- HELPER: GỘP TỪ CHUYÊN NGÀNH THEO SUBJECT_TAG & LỌC TRÙNG TRONG CÙNG 1 BUỔI ---
const buildSubjectDeckData = (subjectMap) => {
  const seen = new Set();
  const words = [];
  const wordTags = {};
  const subjectWords = {};

  Object.entries(subjectMap).forEach(([tag, rawList]) => {
    const uniqueForTag = dedupeWords(rawList);
    subjectWords[tag] = uniqueForTag;
    uniqueForTag.forEach((w) => {
      if (!seen.has(w)) {
        seen.add(w);
        words.push(w);
        wordTags[w] = [tag];
      } else if (!wordTags[w].includes(tag)) {
        wordTags[w].push(tag);
      }
    });
  });

  return { words, wordTags, subjectWords };
};

// --- NGUỒN CHÍNH THỨC: 300 MOST DIFFICULT SAT WORDS (VOCABULARY.COM/LISTS/191545 - ĐÚNG 300 TỪ THEO THỨ TỰ GỐC) ---
const SAT_300_MOST_DIFFICULT = [
  // 1-25 (Vocab 1)
  "abject", "aberration", "abjure", "abnegation", "abrogate", "abscond", "abstruse", "accede", "accost", "accretion",
  "acumen", "adamant", "admonish", "adumbrate", "adverse", "advocate", "affluent", "aggrandize", "alacrity", "alias",
  "ambivalent", "amenable", "amorphous", "anachronistic", "anathema",
  // 26-50 (Vocab 2)
  "annex", "antediluvian", "antiseptic", "apathetic", "antithesis", "apocryphal", "approbation", "arbitrary", "arboreal", "arcane",
  "archetypal", "arrogate", "ascetic", "aspersion", "assiduous", "atrophy", "bane", "bashful", "beguile", "bereft",
  "blandishment", "bilk", "bombastic", "cajole", "callous",
  // 51-75 (Vocab 3)
  "calumny", "camaraderie", "candor", "capitulate", "carouse", "carp", "caucus", "cavort", "circumlocution", "circumscribe",
  "circumvent", "clamor", "cleave", "cobbler", "cogent", "cognizant", "commensurate", "complement", "compunction", "concomitant",
  "conduit", "conflagration", "congruity", "connive", "consign",
  // 76-100 (Vocab 4)
  "constituent", "construe", "contusion", "contrite", "contentious", "contravene", "convivial", "corpulence", "covet", "cupidity",
  "dearth", "debacle", "debauch", "debunk", "defunct", "demagogue", "denigrate", "derivative", "despot", "diaphanous",
  "didactic", "dirge", "disaffected", "discomfit", "disparate",
  // 101-125 (Vocab 5)
  "dispel", "disrepute", "divisive", "dogmatic", "dour", "duplicity", "duress", "eclectic", "edict", "ebullient",
  "egregious", "elegy", "elicit", "embezzlement", "emend", "emollient", "empirical", "emulate", "enervate", "enfranchise",
  "engender", "ephemeral", "epistolary", "equanimity", "equivocal",
  // 126-150 (Vocab 6)
  "espouse", "evanescent", "evince", "exacerbate", "exhort", "execrable", "exigent", "expedient", "expiate", "expunge",
  "extraneous", "extol", "extant", "expurgate", "fallacious", "fatuous", "fetter", "flagrant", "foil", "forbearance",
  "fortuitous", "fractious", "garrulous", "gourmand", "grandiloquent",
  // 151-175 (Vocab 7)
  "gratuitous", "hapless", "hegemony", "heterogenous", "iconoclast", "idiosyncratic", "impecunious", "impetuous", "impinge", "impute",
  "inane", "inchoate", "incontrovertible", "incumbent", "inexorable", "inimical", "injunction", "inoculate", "insidious", "instigate",
  "insurgent", "interlocutor", "intimation", "inure", "invective",
  // 176-200 (Vocab 8)
  "intransigent", "inveterate", "irreverence", "knell", "laconic", "largesse", "legerdemain", "libertarian", "licentious", "linchpin",
  "litigant", "maelstrom", "maudlin", "maverick", "mawkish", "maxim", "mendacious", "modicum", "morass", "mores",
  "munificent", "multifarious", "nadir", "negligent", "neophyte",
  // 201-225 (Vocab 9)
  "noisome", "noxious", "obdurate", "obfuscate", "obstreperous", "officious", "onerous", "ostensible", "ostracism", "palliate",
  "panacea", "paradigm", "pariah", "partisan", "paucity", "pejorative", "pellucid", "penchant", "penurious", "pert",
  "pernicious", "pertinacious", "phlegmatic", "philanthropic", "pithy",
  // 226-250 (Vocab 10)
  "platitude", "plaudit", "plenitude", "plethora", "portent", "potentate", "preclude", "predilection", "preponderance", "presage",
  "probity", "proclivity", "profligate", "promulgate", "proscribe", "protean", "prurient", "puerile", "pugnacious", "pulchritude",
  "punctilious", "quaint", "quixotic", "quandary", "recalcitrant",
  // 251-275 (Vocab 11)
  "redoubtable", "relegate", "remiss", "reprieve", "reprobate", "rescind", "requisition", "rife", "sanctimonious", "sanguine",
  "scurrilous", "semaphore", "serendipity", "sobriety", "solicitous", "solipsism", "spurious", "staid", "stolid", "subjugate",
  "surfeit", "surreptitious", "swarthy", "tangential", "tome",
  // 276-300 (Vocab 12)
  "toady", "torpid", "travesty", "trenchant", "trite", "truculent", "turpitude", "ubiquitous", "umbrage", "upbraid",
  "utilitarian", "veracity", "vestige", "vicissitude", "vilify", "virtuoso", "vitriolic", "vituperate", "vociferous", "wanton",
  "winsome", "yoke", "zephyr", "wily", "tirade"
];

// --- DỮ LIỆU CHUYÊN NGÀNH LEVEL C (VOCAB 13 - 16) GẮN NHÃN SUBJECT_TAG ---
const LEVEL_C_V13_DATA = buildSubjectDeckData({
  Biology: [
    // Biology-Structure and Function - Introductory (1520093 - 26 words)
    "cardiovascular system", "cell", "circulation", "circulatory system", "digestion", "digestive system", "endoskeleton",
    "energy", "exoskeleton", "function", "heart rate", "immune system", "muscle", "nervous system", "organ", "organism",
    "reflex", "regulation", "respiration", "respiratory system", "response", "skeletal system", "skeleton", "stimulus",
    "structure", "tissue",
    // Cell Biology - Middle School (1517208 - 72 words)
    "active transport", "aerobic", "anaerobic", "anaphase", "ATP", "cell", "cell division", "cell membrane", "cell theory",
    "cell wall", "cellular respiration", "cellulose", "centriole", "centromere", "chloroplast", "chromatid", "chromatin",
    "chromoplast", "chromosome", "cilium", "concentration gradient", "cytokinesis", "cytoplasm", "cytoskeleton", "daughter cell",
    "differentiation", "diffusion", "diploid", "DNA", "eukaryote", "extracellular", "flagellum", "gamete", "Golgi apparatus",
    "haploid", "lysosome", "meiosis", "metaphase", "metastasis", "microscopic", "mitochondrion", "mitosis", "molecule",
    "multicellular", "mutagen", "nucleolus", "nucleus", "organ", "organelle", "osmosis", "passive transport", "permeable",
    "photosynthesis", "pilus", "plant cell", "plasma membrane", "plastid", "prokaryote", "prophase", "protein", "pseudopod",
    "ribosome", "somatic cell", "specialization", "specialized", "stem cell", "telophase", "tissue", "unicellular", "vacuole",
    "vesicle", "zygote",
    // Marine Biology - Introductory (1512446 - 62 words)
    "adaptation", "algae", "anemone", "baleen", "barnacle", "barrier reef", "biodiversity", "bioluminescence", "bivalve",
    "blubber", "bony fish", "buoyancy", "carnivore", "cartilage", "community", "coral", "coral reef", "crustacean",
    "dorsal fin", "ecosystem", "endangered", "environment", "estuary", "extinct", "fin", "food chain", "food web", "gill",
    "habitat", "herbivore", "invertebrate", "jellyfish", "kelp", "larva", "lateral line", "mammal", "manatee", "mollusk",
    "niche", "octopus", "pectoral fin", "plankton", "pollution", "predator", "prey", "radial symmetry", "regeneration",
    "salinity", "scale", "seaweed", "shark", "species", "sponge", "squid", "starfish", "stingray", "swim bladder",
    "tentacle", "turtle", "vertebrate", "water pollution", "whale"
  ],
  Chemistry: [
    // Chemistry - Introductory (1560809 - 86 words)
    "absorption", "accuracy", "acid", "atom", "balance", "base", "beaker", "boil", "boiling point", "brittle", "buoyancy",
    "catalyst", "charge", "chemical bond", "chemical change", "chemical formula", "chemical property", "chemical reaction",
    "chemistry", "combustion", "composition", "compound", "concentration", "condensation", "conduct", "conductivity",
    "conductor", "crystal", "density", "dilution", "dissolve", "ductile", "electron", "element", "energy", "equilibrium",
    "evaporation", "freezing", "freezing point", "gas", "heat", "law of conservation of matter", "liquid", "litmus test",
    "luster", "malleable", "mass", "matter", "melting point", "metal", "mixture", "molecule", "neutral", "neutron", "nucleus",
    "periodic table", "pH", "pH scale", "phase", "phase change", "physical change", "physical property", "precipitate",
    "precision", "product", "property", "proton", "reactant", "reaction", "reagent", "salinity", "solid", "solubility",
    "solute", "solution", "solvent", "state of matter", "substance", "surface tension", "suspension", "temperature",
    "test tube", "vaporization", "viscosity", "volume", "weight"
  ]
});

const LEVEL_C_V14_DATA = buildSubjectDeckData({
  Physics: [
    // Physics - Introductory (1555218 - 183 words)
    "absorb", "absorption", "acceleration", "action", "ampere", "amplitude", "atom", "attraction", "axle", "bar magnet",
    "battery", "brightness", "calorie", "charge", "chemical energy", "circuit", "closed circuit", "collision", "color",
    "compass", "compression", "conduct", "conduction", "conductivity", "conductor", "conservation", "conservation of energy",
    "conservation of momentum", "convection", "conversion", "crest", "current", "deceleration", "diffraction", "direction",
    "distance", "drag", "elasticity", "electric", "electric charge", "electric current", "electrical", "electrical circuit",
    "electrical energy", "electricity", "electromagnet", "electromagnetic", "electromagnetic radiation", "electron", "emission",
    "emit", "energy", "equilibrium", "field", "force", "free fall", "frequency", "friction", "fulcrum", "gear",
    "geothermal energy", "gravitational force", "gravity", "heat", "hertz", "hydroelectric", "hydroelectricity", "impact",
    "incandescence", "inclined plane", "inductor", "inertia", "insulate", "insulation", "insulator", "intensity", "interaction",
    "ion", "kinetic energy", "law of conservation of energy", "lever", "lift", "light", "load", "loudness", "luminescence",
    "machine", "magnet", "magnetic", "magnetic force", "magnetic pole", "magnetism", "magnitude", "mass", "matter",
    "mechanical energy", "medium", "metal", "microwave", "model", "molecule", "momentum", "motion", "negative charge",
    "neutral", "Newton's first law", "Newton's second law", "Newton's third law", "nonrenewable", "nucleus", "open circuit",
    "parallel circuit", "particle", "peak", "pendulum", "permanent magnet", "pitch", "pivot", "positive charge",
    "potential energy", "power", "prism", "projectile", "proton", "pulley", "radiation", "ratio", "reaction", "reflection",
    "refraction", "renewable", "repel", "resistance", "resistor", "scattering", "screw", "semiconductor", "series circuit",
    "sight", "simple machine", "slope", "solar energy", "solar heater", "solar radiation", "sound", "sound wave", "spectrum",
    "speed", "static electricity", "strain", "stress", "surface", "switch", "system", "temperature", "tension", "terminal",
    "thermal", "thermal equilibrium", "thrust", "time", "transfer", "transformation", "transmission", "transmit", "transverse",
    "vacuum", "velocity", "vibration", "visible", "visible light", "vision", "volt", "voltage", "watt", "wave", "wavelength",
    "wedge", "weight", "wheel", "wheel and axle", "wind power", "work"
  ],
  Astronomy: [
    // Space Science (Astronomy) - Introductory (1430452 - 139 words)
    "absorb", "asteroid", "asteroid belt", "astronomer", "astronomy", "atmosphere", "big bang theory", "Big Dipper",
    "black hole", "brightness", "celestial body", "Celsius scale", "comet", "constellation", "core", "corona", "cosmology",
    "cosmos", "crater", "cycle", "cyclical", "debris", "direction", "distance", "earth", "eclipse", "element", "elliptical",
    "emit", "energy", "eternity", "expand", "Fahrenheit", "force", "full moon", "galaxy", "Galileo Galilei", "gas",
    "gas giant", "gibbous", "gravity", "harvest moon", "heliocentric", "hemisphere", "high tide", "hypothesis", "interstellar",
    "iron", "Isaac Newton", "Jupiter", "leap year", "life cycle", "lifespan", "light", "light year", "Little Dipper",
    "low tide", "luminous", "lunar", "lunar eclipse", "lunar module", "magnify", "mare", "Mars", "mass", "matter", "Mercury",
    "meteor", "meteorite", "meteoroid", "meteor shower", "Milky Way", "month", "moon", "motion", "NASA", "nebula", "Neptune",
    "new moon", "Nicolaus Copernicus", "North Pole", "North Star", "nova", "observatory", "orbit", "outer planet", "oxygen",
    "phase", "planet", "plasma", "Pluto", "pole", "position", "primordial", "red giant", "reflect", "reflection", "revolution",
    "revolve", "ring", "rotate", "rotation", "satellite", "Saturn", "scale", "season", "solar", "solar eclipse",
    "solar system", "South Pole", "space", "space shuttle", "space station", "speed", "spiral galaxy", "star", "star chart",
    "stellar", "Sun", "supergiant", "supernova", "surface", "system", "telescope", "theory", "tide", "tilt", "time",
    "universe", "Uranus", "vacuum", "Venus", "wane", "waning", "wax", "waxing", "weight", "white dwarf", "year"
  ]
});

const LEVEL_C_V15_DATA = buildSubjectDeckData({
  History: [
    // History of Earth - Introductory (1537966 - 41 words)
    "asteroid", "bed", "big bang theory", "canyon", "climate change", "continent", "continental drift", "crater", "crust",
    "decay", "earthquake", "eon", "epoch", "era", "erosion", "eruption", "evolution", "extinction", "fault", "fossil",
    "geology", "ice age", "igneous", "index fossil", "metamorphic", "meteorite", "mountain chain", "ocean floor",
    "paleontology", "Pangaea", "period", "plate", "plate tectonics", "prehistoric", "ridge", "sedimentary",
    "sedimentary rock", "solar system", "stratum", "time scale", "volcano",
    // Native American History - Introductory (1446568 - 33 words)
    "agriculture", "ancestor", "arrowhead", "barter", "bison", "brave", "buffalo", "canoe", "chief", "clan", "colonialism",
    "colony", "confederation", "hogan", "lodge", "maize", "mesa", "moccasin", "nomad", "potlatch", "powwow", "pueblo",
    "reservation", "shaman", "spirit", "tepee", "toboggan", "tomahawk", "totem pole", "treaty", "tribe", "weave", "wigwam",
    // American History - Introductory (1583675 - 175 words)
    "abolitionist", "Abraham Lincoln", "Alexander Hamilton", "Allies", "amend", "amendment", "American Civil War",
    "American Revolution", "Andrew Jackson", "Andrew Johnson", "annex", "Articles of Confederation", "assembly line",
    "baby boom", "Battle of Gettysburg", "Battle of Midway", "Benedict Arnold", "Benjamin Franklin", "Benjamin Harrison",
    "Bill Clinton", "Bill of Rights", "blockade", "Boston Tea Party", "boycott", "cabinet", "Calvin Coolidge", "cash crop",
    "Chester A. Arthur", "citizen", "civil disobedience", "civil right", "civil war", "Cold War", "colony", "communism",
    "Confederacy", "Constitution", "D-day", "Declaration of Independence", "diversity", "draft", "dust bowl",
    "Dwight D. Eisenhower", "Eleanor Roosevelt", "electoral college", "Eli Whitney", "Elizabeth Cady Stanton", "Ellis Island",
    "embargo", "faction", "federalism", "foreign policy", "Franklin Delano Roosevelt", "Franklin Pierce", "Frederick Douglass",
    "French and Indian War", "frontier", "George H.W. Bush", "George W. Bush", "George Washington", "Gerald Ford",
    "Gettysburg Address", "Great Depression", "Grover Cleveland", "Gulf War", "Harlem Renaissance", "Harry Truman",
    "Henry Ford", "Herbert Hoover", "immigrant", "impeach", "Industrial Revolution", "inflation", "installment plan",
    "integration", "interstate highway", "James A. Garfield", "James Buchanan", "James K. Polk", "James Madison",
    "James Monroe", "Jimmy Carter", "John Adams", "John Fitzgerald Kennedy", "John Quincy Adams", "John Tyler",
    "Joseph McCarthy", "Korean War", "labor union", "land grant", "League of Nations", "lend-lease",
    "Lewis and Clark Expedition", "Lexington and Concord", "Louisiana Purchase", "Lyndon Baines Johnson",
    "Martin Luther King Jr.", "Martin Van Buren", "mass medium", "mass production", "melting pot", "Mexican War", "militia",
    "Millard Fillmore", "Missouri Compromise", "monopoly", "Monroe Doctrine", "multiculturalism", "Native American", "NATO",
    "neutrality", "New Deal", "Panama Canal", "patriotism", "Pearl Harbor", "poll tax", "propaganda", "public works",
    "ratify", "ration", "recall", "recession", "Reconstruction", "redcoat", "referendum", "republic", "reservation",
    "Richard Nixon", "Robert E. Lee", "Ronald Reagan", "Rosa Parks", "Rutherford B. Hayes", "secede", "secession",
    "sedition", "segregation", "sharecropper", "sit-down strike", "sit-in", "slavery", "Social Security",
    "Spanish-American War", "stalemate", "state", "states' rights", "stock market", "strike", "suburb", "suffrage",
    "supply-side economics", "Supreme Court", "tariff", "tenement", "Theodore Roosevelt", "Thomas Edison", "Thomas Jefferson",
    "treaty", "Ulysses S. Grant", "union", "United Nations", "urbanization", "vaudeville", "veto", "victory garden",
    "Vietnam War", "War of 1812", "Warren Gamaliel Harding", "William Henry Harrison", "William Howard Taft",
    "William McKinley", "Woodrow Wilson", "World War I", "World War II", "Yorktown", "Zachary Taylor"
  ],
  Politics: [
    // Some Political and Philosophical -isms (136823 - 24 words)
    "absolutism", "altruism", "asceticism", "capitalism", "communism", "consumerism", "despotism", "egoism", "empiricism",
    "fatalism", "feminism", "hedonism", "humanism", "idealism", "individualism", "isolationism", "liberalism", "materialism",
    "nationalism", "nihilism", "pragmatism", "rationalism", "socialism", "totalitarianism"
  ],
  Economics: [
    // Economics I (7712718 - 20 words)
    "antitrust", "capital", "capitalism", "commodity", "deficit", "deflation", "demand", "export", "fiscal", "import",
    "industrial", "inflation", "labor", "laissez faire", "monopoly", "recession", "resource", "supply", "surplus", "trade",
    // Economics II (GED Social Studies collection / 7712730 - 16 words)
    "bankruptcy", "barter", "collective bargaining", "competition", "consumer", "currency", "economics", "embargo",
    "entrepreneur", "gold standard", "minimum wage", "per capita", "scarcity", "stockholder", "subsidy", "union"
  ]
});

const LEVEL_C_V16_DATA = buildSubjectDeckData({
  Geography: [
    // Political Geography - Middle School (1461688 - 29 words)
    "annex", "balance of power", "boundary", "buffer state", "capital", "city-state", "colonialism", "colonization",
    "confederation", "democratization", "empire", "enclave", "European Union", "federalism", "frontier", "globalization",
    "heartland", "imperialism", "international waters", "landlocked", "multinational", "reunification", "self-determination",
    "sovereignty", "state", "states' rights", "territory", "theocracy", "United Nations",
    // Human Geography - Middle School (1571291 - 134 words)
    "agribusiness", "air pollution", "annexation", "assimilation", "autonomy", "biodiversity", "birth rate", "bloc",
    "boundary", "buffer state", "capital", "cartography", "caste", "census", "cereal", "city-state", "colonialism",
    "colonization", "colony", "combine", "concentration", "confederation", "connectivity", "conservation", "cottage industry",
    "creole", "crop", "cultivation", "culture", "custom", "daylight-savings time", "demarcation", "demography", "density",
    "deportation", "desertification", "development", "dialect", "ecology", "emigration", "enclave", "epidemic", "equator",
    "ethnic", "ethnicity", "explorer", "floodplain", "fossil fuel", "frontier", "gentrification", "globalization",
    "Greenwich Mean Time", "gross domestic product", "homeland", "horticulture", "hydroelectric", "immigration", "imperialism",
    "Industrial Revolution", "infrastructure", "kinship", "landlocked", "latitude", "life expectancy", "literacy", "longitude",
    "mass production", "megalopolis", "meridian", "migration", "mobility", "monotheism", "mortality rate", "nation",
    "nationalism", "nationality", "NATO", "natural resource", "nomad", "overpopulation", "ozone", "paddy", "parallel",
    "pasture", "patriotism", "pidgin", "pilgrimage", "plantation", "polytheism", "population", "population growth",
    "preservation", "prime meridian", "productivity", "public housing", "quota", "racism", "ranching", "reaper", "recycling",
    "redline", "refugee", "region", "regionalism", "renewable resource", "repatriation", "resource", "scale", "secession",
    "sect", "secular", "segregation", "settlement", "sovereignty", "sphere", "sprawl", "standard of living",
    "subsistence farming", "suffrage", "superpower", "sustainability", "sustainable", "symbol", "taboo", "textile",
    "time zone", "township", "treaty", "underclass", "underpopulated", "United Nations", "urbanization", "urban renewal",
    "zoning",
    // Physical Geography - Introductory (1575098 - 123 words)
    "acid rain", "aquifer", "archipelago", "arid", "atmosphere", "barometer", "bay", "bedrock", "biome", "canyon", "cavern",
    "channel", "cirrus cloud", "clay", "cliff", "climate", "cold front", "condensation", "continent", "continental drift",
    "core", "crater", "crust", "cumulus cloud", "current", "cyclone", "delta", "desert", "desertification", "dune",
    "earthquake", "ecosystem", "equator", "erosion", "estuary", "evaporation", "eye", "fault line", "fauna", "flora", "fog",
    "food chain", "forecast", "front", "geyser", "glacier", "global warming", "gorge", "hail", "humidity", "hurricane",
    "iceberg", "island", "isthmus", "lagoon", "lake", "landslide", "latitude", "lava", "lightning", "longitude", "magma",
    "magnitude", "mantle", "marsh", "meridian", "mesa", "meteorology", "mineral", "monsoon", "mountain", "natural resource",
    "nimbus cloud", "oasis", "ocean", "ozone layer", "peninsula", "permafrost", "physical geography", "plain", "plankton",
    "plate tectonics", "plateau", "prairie", "precipitation", "rain", "rainforest", "reef", "river", "runoff", "savanna",
    "sea", "sediment", "silt", "sleet", "snow", "sod", "soil", "sound", "spring", "stalactite", "stalagmite", "strait",
    "stratum", "swamp", "temperature", "terrain", "thermometer", "thunderstorm", "thunder", "tide", "tornado", "tributary",
    "tsunami", "tundra", "typhoon", "valley", "vegetation", "volcano", "waterfall", "weather", "wind", "wind vane"
  ]
});

// --- DỮ LIỆU CHUẨN HÓA SẴN: 22 TỪ ARCHAIC ENGLISH (LEVEL CORE - VOCABULARY 20) ---
const ARCHAIC_ENGLISH_PRESETS = [
  { word: "thou", pos: "pron.", phonetic: "/ðaʊ/", meaning_en: "You (singular subject pronoun)", vietnamese: "Ngươi, bạn (chủ ngữ ngôi 2 số ít)", connotation: "neutral", example: "Thou shalt not fear the complexities of classical SAT literature passages.", origin: "Tiếng Anh cổ 'þū', dùng làm chủ ngữ ngôi 2 số ít trong văn học Shakespeare & Kinh Thánh.", blurb: "Xuất hiện thường xuyên trong các đoạn trích kịch/thơ cổ điển trên SAT. Luôn đóng vai trò chủ ngữ đứng trước động từ." },
  { word: "thee", pos: "pron.", phonetic: "/ðiː/", meaning_en: "You (singular object pronoun)", vietnamese: "Ngươi, bạn (tân ngữ ngôi 2 số ít)", connotation: "neutral", example: "Shall I compare thee to a summer's day?", origin: "Tiếng Anh cổ 'þē', dạng tân ngữ của 'thou'.", blurb: "Đóng vai trò tân ngữ (sau động từ hoặc giới từ), tương đương với 'you' trong tiếng Anh hiện đại." },
  { word: "thy", pos: "det.", phonetic: "/ðaɪ/", meaning_en: "Your (possessive determiner before consonant sounds)", vietnamese: "Của ngươi, của bạn (tính từ sở hữu)", connotation: "neutral", example: "Guard thy reputation carefully in matters of public debate.", origin: "Rút gọn từ 'thine' (tiếng Anh cổ 'þīn') khi đứng trước phụ âm.", blurb: "Tương đương với 'your' trước danh từ bắt đầu bằng phụ âm (vd: thy heart, thy name)." },
  { word: "thine", pos: "pron./det.", phonetic: "/ðaɪn/", meaning_en: "Yours; your (before vowel sounds)", vietnamese: "Của ngươi (đại từ sở hữu hoặc đứng trước nguyên âm)", connotation: "neutral", example: "To thine own self be true, and it must follow as the night the day.", origin: "Tiếng Anh cổ 'þīn', cùng gốc với 'mine'.", blurb: "Dùng như 'yours' khi đứng độc lập, hoặc thay cho 'thy' khi đứng trước nguyên âm (vd: thine eyes)." },
  { word: "ye", pos: "pron.", phonetic: "/jiː/", meaning_en: "You (plural pronoun)", vietnamese: "Các ngươi, các bạn (ngôi 2 số nhiều)", connotation: "neutral", example: "Hear ye the grievances of the citizens assembled in the square.", origin: "Tiếng Anh cổ 'gē', đại từ chủ ngữ ngôi 2 số nhiều.", blurb: "Thường gặp trong văn bản lịch sử và diễn văn cổ điển để gọi tập thể người nghe." },
  { word: "hath", pos: "v.", phonetic: "/hæθ/", meaning_en: "Has (archaic 3rd person singular of 'have')", vietnamese: "Có, sở hữu; trợ động từ (ngôi 3 số ít)", connotation: "neutral", example: "The monarch hath declared a formal truce between the rival provinces.", origin: "Đuôi '-th' là hình thức chia động từ ngôi 3 số ít thời Tiếng Anh cận đại.", blurb: "Tương đương hoàn toàn với 'has' (cả động từ thường lẫn trợ động từ thì hiện tại hoàn thành)." },
  { word: "doth", pos: "v.", phonetic: "/dʌθ/", meaning_en: "Does (archaic 3rd person singular of 'do')", vietnamese: "Làm, thực hiện (ngôi 3 số ít)", connotation: "neutral", example: "The lady doth protest too much, methinks.", origin: "Hình thức cổ của 'does' trong tiếng Anh thời Elizabeth.", blurb: "Thường đứng trước động từ nguyên mẫu để nhấn mạnh hành động hoặc tạo nhịp điệu thơ." },
  { word: "dost", pos: "v.", phonetic: "/dʌst/", meaning_en: "Do (archaic 2nd person singular of 'do')", vietnamese: "Làm, thực hiện (ngôi 2 số ít đi với 'thou')", connotation: "neutral", example: "Why dost thou hesitate when the evidence is unmistakably clear?", origin: "Đuôi '-st' đặc trưng cho động từ đi kèm chủ ngữ 'thou'.", blurb: "Luôn đi cặp với 'thou' để đặt câu hỏi hoặc nhấn mạnh (tương đương 'do you')." },
  { word: "art", pos: "v.", phonetic: "/ɑːrt/", meaning_en: "Are (archaic 2nd person singular of 'be')", vietnamese: "Thì, là, ở (ngôi 2 số ít đi với 'thou')", connotation: "neutral", example: "Wherefore art thou so reluctant to accept the treaty?", origin: "Tiếng Anh cổ 'eart', dạng chia của 'be' theo ngôi 'thou'.", blurb: "Cẩn thận bẫy SAT: khi đi cùng 'thou', 'art' là động từ 'are', KHÔNG phải danh từ 'nghệ thuật'." },
  { word: "wast", pos: "v.", phonetic: "/wɒst/", meaning_en: "Was / Were (archaic past tense with 'thou')", vietnamese: "Thì, là, ở (quá khứ ngôi 2 số ít)", connotation: "neutral", example: "Thou wast present in the chamber when the decree was signed.", origin: "Quá khứ đơn cổ của 'be' đi kèm ngôi 'thou'.", blurb: "Tương đương với 'you were' trong các đoạn tự sự hoặc đối thoại lịch sử." },
  { word: "canst", pos: "v.", phonetic: "/kænst/", meaning_en: "Can (archaic 2nd person singular)", vietnamese: "Có thể (ngôi 2 số ít)", connotation: "neutral", example: "If thou canst discern the author's subtle irony, the passage becomes clear.", origin: "Động từ khuyết thiếu 'can' chia với đuôi '-st' theo 'thou'.", blurb: "Tương đương 'you can', thường gặp trong thơ và kịch thế kỷ 16–19." },
  { word: "shalt", pos: "v.", phonetic: "/ʃælt/", meaning_en: "Shall (archaic 2nd person singular expressing resolve)", vietnamese: "Sẽ (ý chí mạnh mẽ, lời hứa, ngôi 2 số ít)", connotation: "neutral", example: "Thou shalt witness the consequences of unchecked ambition.", origin: "Dạng cổ của 'shall' đi với 'thou'.", blurb: "Thể hiện mệnh lệnh, lời thề hoặc dự báo chắc chắn sẽ xảy ra." },
  { word: "wouldst", pos: "v.", phonetic: "/wʊdst/", meaning_en: "Would (archaic 2nd person singular expressing wish/condition)", vietnamese: "Sẽ, muốn (ý muốn/giả định, ngôi 2 số ít)", connotation: "neutral", example: "What wouldst thou advise if the council rejected this proposal?", origin: "Dạng cổ của 'would' đi với 'thou'.", blurb: "Dùng trong câu điều kiện giả định hoặc hỏi ý muốn một cách trang trọng." },
  { word: "hither", pos: "adv.", phonetic: "/ˈhɪð.ər/", meaning_en: "Here; to or toward this place", vietnamese: "Đến đây, ở đây", connotation: "neutral", example: "Come hither and examine the manuscript before the ink fades.", origin: "Tiếng Anh cổ 'hider', chỉ phương hướng tiến lại gần người nói.", blurb: "Thường xuất hiện trong cụm 'hither and thither' (đây đó, khắp nơi) hoặc đi sau động từ 'come'." },
  { word: "whither", pos: "adv.", phonetic: "/ˈwɪð.ər/", meaning_en: "Where; to what place or state", vietnamese: "Đến nơi nào đó, đi về đâu", connotation: "neutral", example: "Whither shall this fledgling republic turn in times of crisis?", origin: "Tiếng Anh cổ 'hwider', hỏi về điểm đến/hướng đi.", blurb: "Khác với 'where' (ở đâu), 'whither' nhấn mạnh đích đến hoặc hướng phát triển tương lai." },
  { word: "whence", pos: "adv.", phonetic: "/wens/", meaning_en: "From where; from what place or source", vietnamese: "Từ nơi nào đó, từ nguồn nào", connotation: "neutral", example: "The travelers returned to the coastal village whence they had departed.", origin: "Tiếng Anh trung đại 'whennes' (từ đâu).", blurb: "Bẫy ngữ pháp cổ điển: bản thân 'whence' đã bao hàm nghĩa 'from', tương đương 'from where'." },
  { word: "anon", pos: "adv.", phonetic: "/əˈnɒn/", meaning_en: "Soon; shortly; right away", vietnamese: "Ngay lập tức, lát nữa, chẳng bao lâu", connotation: "neutral", example: "Wait patiently in the courtyard, for the envoy will arrive anon.", origin: "Tiếng Anh cổ 'on ān' (trong một lúc, ngay lập tức).", blurb: "Trong kịch Shakespeare, 'Anon!' thường là câu đáp nhanh của người hầu mang nghĩa 'Có mặt ngay!'." },
  { word: "perchance", pos: "adv.", phonetic: "/pərˈtʃæns/", meaning_en: "Perhaps; by chance; maybe", vietnamese: "Có lẽ, tình cờ, may ra", connotation: "neutral", example: "To sleep, perchance to dream—ay, there's the rub.", origin: "Từ tiếng Pháp cổ 'par cheance' (do tình cờ).", blurb: "Tương đương với 'perhaps' hoặc 'possibly', mang giọng điệu suy tư, trang trọng." },
  { word: "alas", pos: "interj.", phonetic: "/əˈlæs/", meaning_en: "Used to express grief, pity, or regret", vietnamese: "Than ôi, ôi chao (biểu lộ nỗi buồn/tiếc nuối)", connotation: "negative", example: "Alas, the ambitious reform failed to garner sufficient support in parliament.", origin: "Từ tiếng Pháp cổ 'a las' (hỡi kẻ khốn khổ).", blurb: "Dấu hiệu nhận diện cực nhanh giọng điệu bi thương (mournful/regretful) trong câu hỏi Tone trên SAT." },
  { word: "wherefore", pos: "adv.", phonetic: "/ˈweər.fɔːr/", meaning_en: "Why; for what reason or purpose", vietnamese: "Tại sao, vì lý do gì", connotation: "neutral", example: "O Romeo, Romeo, wherefore art thou Romeo?", origin: "Ghép từ 'where' + 'for' (vì điều gì).", blurb: "Bẫy kinh điển nhất của Archaic English: 'wherefore' nghĩa là WHY (tại sao), tuyệt đối KHÔNG phải 'ở đâu'!" },
  { word: "ere", pos: "prep./conj.", phonetic: "/eər/", meaning_en: "Before (in time)", vietnamese: "Trước khi", connotation: "neutral", example: "The expedition reached the mountain pass ere nightfall descended.", origin: "Tiếng Anh cổ 'ǣr' (sớm hơn, trước đó).", blurb: "Tương đương hoàn toàn với 'before' khi chỉ mốc thời gian trong thơ và văn xuôi thế kỷ 18–19." },
  { word: "deem", pos: "v.", phonetic: "/diːm/", meaning_en: "To regard, judge, or consider in a specified way", vietnamese: "Đánh giá, cho rằng, coi như", connotation: "neutral", example: "The committee deemed the preliminary findings too inconclusive to publish.", origin: "Tiếng Anh cổ 'dēman' (phán xét, xét xử).", blurb: "Từ mang phong cách cổ trang trọng nhưng vẫn dùng RẤT nhiều trong các đoạn đọc học thuật Digital SAT." }
].map((item, idx, arr) => {
  const d1 = arr[(idx + 5) % arr.length].meaning_en;
  const d2 = arr[(idx + 11) % arr.length].meaning_en;
  const d3 = arr[(idx + 17) % arr.length].meaning_en;

  const roleAnswer = item.pos.includes("pron.") || item.pos.includes("det.")
    ? `Đại từ / từ chỉ định ngôi thứ 2 cổ điển (${item.meaning_en})`
    : item.pos.includes("v.")
      ? `Động từ cổ điển diễn đạt hành động / trạng thái (${item.meaning_en})`
      : item.pos.includes("interj.")
        ? `Thán từ biểu lộ cảm xúc bi thương, tiếc nuối (${item.meaning_en})`
        : `Trạng từ / liên từ cổ chỉ thời gian, nơi chốn hoặc lý do (${item.meaning_en})`;

  const rolePool = [
    `Đại từ / từ chỉ định ngôi thứ 2 cổ điển (${item.meaning_en})`,
    `Động từ cổ điển diễn đạt hành động / trạng thái (${item.meaning_en})`,
    `Thán từ biểu lộ cảm xúc bi thương, tiếc nuối (${item.meaning_en})`,
    `Trạng từ / liên từ cổ chỉ thời gian, nơi chốn hoặc lý do (${item.meaning_en})`
  ];
  const roleDistractors = [
    "Danh từ trừu tượng dùng để đặt tên cho các học thuyết khoa học hiện đại",
    "Tính từ miêu tả mức độ châm biếm gay gắt trong báo chí đương đại",
    "Trạng từ chỉ tần suất lặp lại đều đặn trong thí nghiệm định lượng",
    "Liên từ nhượng bộ mang nghĩa tương đương 'nonetheless' trong văn nghị luận"
  ].filter((d) => d !== roleAnswer).slice(0, 3);
  const tier2Options = [roleAnswer, ...roleDistractors];

  const tier3Options = [
    item.example,
    `The laboratory measured the exact ${item.word} of the chemical compound in millimeters.`,
    `Because of the sudden ${item.word}, the economic forecast became overly optimistic.`,
    `She purchased a brand-new ${item.word} to decorate the modern conference room.`
  ];

  return {
    word: item.word,
    phonetic: item.phonetic,
    type: item.pos,
    meaning_en: item.meaning_en,
    connotation: item.connotation,
    connotationNote: item.connotation === "negative" ? "Biểu lộ sự tiếc nuối, bi thương" : "Từ cổ (Archaic English) mang sắc thái trang trọng",
    vietnamese: item.vietnamese,
    origin: item.origin,
    blurb: item.blurb,
    confusables: item.word === "wherefore"
      ? [{ word: "where", meaning: "Ở đâu", trap: "Học sinh rất hay nhầm 'wherefore' là 'ở đâu', thực chất nghĩa là 'tại sao' (why)." }]
      : item.word === "art"
        ? [{ word: "art (n.)", meaning: "Nghệ thuật", trap: "Khi đi sau 'thou', 'art' là động từ to-be ('are'), không phải danh từ nghệ thuật." }]
        : [],
    synonyms: [],
    antonyms: [],
    examples: [{ type: "Classical / SAT Literature", source: "Archaic English Core", text: item.example }],
    quizzes: [
      {
        level: "Dễ",
        questionType: "Nghĩa trong ngữ cảnh",
        hint: "Đọc kỹ câu trích dẫn cổ điển và quy đổi sang nghĩa tiếng Anh hiện đại tương đương.",
        question: `In the sentence "${item.example}", what does "${item.word}" most nearly mean in modern English?`,
        options: [item.meaning_en, d1, d2, d3],
        answer: item.meaning_en,
        explanation: `Trong tiếng Anh cổ (Archaic English), "${item.word}" tương đương với "${item.meaning_en}" (${item.vietnamese}).`
      },
      {
        level: "Trung bình",
        questionType: "Chức năng & Sắc thái cổ điển",
        hint: `Chú ý từ loại (${item.pos}) và vị trí ngữ pháp của "${item.word}" trong văn học cổ điển.`,
        question: `Which description BEST captures the grammatical function and nuance of "${item.word}" in classical SAT passages?`,
        options: tier2Options,
        answer: roleAnswer,
        explanation: `"${item.word}" thuộc nhóm từ loại "${item.pos}" trong Archaic English, dùng với chức năng: ${roleAnswer}.`
      },
      {
        level: "Khó",
        questionType: "Bẫy dùng từ văn học SAT",
        hint: `Chỉ có 1 câu dùng "${item.word}" đúng chức năng ngữ pháp và sắc thái văn cảnh; 3 câu kia gài bẫy nhầm từ loại.`,
        question: `Which sentence uses "${item.word}" MOST ACCURATELY in a classical or SAT Literature context?`,
        options: tier3Options,
        answer: item.example,
        explanation: `Câu đúng là "${item.example}" vì dùng "${item.word}" đúng từ loại (${item.pos}) và nghĩa cổ điển (${item.vietnamese}). 3 phương án còn lại đều dùng sai sang vị trí danh từ hiện đại.`
      }
    ],
    quizVersion: 4,
    suggestions: ["wherefore", "whence", "perchance"].filter((s) => s !== item.word),
    isError: false
  };
});

// --- LỘ TRÌNH TOÀN HỆ THỐNG 80 BUỔI: LEVEL CORE (20) • LEVEL B (20) • LEVEL C (20) • LEVEL D (20) ---
const VOCAB_COM_CURRICULUM = [
  // ===================== KHÓA LEVEL CORE (20 BUỔI) =====================
  {
    id: 'core_v01', level: 'CORE', sessionNumber: 1, group: 'Math SAT', category: 'math', sessionType: 'standard',
    badge: 'Vocabulary 1', title: 'Math — Heart of Algebra (List 1–2)',
    subListsMatched: 'Heart of Algebra, List 1 (25) + Heart of Algebra, List 2 (25)',
    homeworkNote: 'Thuộc nghĩa thuật ngữ Toán SAT phần Đại số cơ bản (Heart of Algebra).',
    words: dedupeWords([
      "axis", "coefficient", "component", "coordinate", "digit", "factor", "formula", "fraction", "function", "graph",
      "integer", "intersect", "irrational", "linear", "negative", "operation", "plane", "positive", "product", "quadrant",
      "quotient", "rational", "root", "sequence", "slope",
      "binomial", "constant", "conversion", "cube", "decimal", "equation", "equivalent", "exponent", "expression", "factorization",
      "finite", "interval", "logarithm", "matrix", "notation", "parabola", "polynomial", "prime", "proof", "property",
      "range", "series", "simplify", "unit", "variable"
    ])
  },
  {
    id: 'core_v02', level: 'CORE', sessionNumber: 2, group: 'Math SAT', category: 'math', sessionType: 'standard',
    badge: 'Vocabulary 2', title: 'Math — PSDA + Passport to Advanced Math',
    subListsMatched: 'Problem Solving and Data Analysis (25) + Passport to Advanced Math (20)',
    homeworkNote: 'Thuộc thuật ngữ Xác suất thống kê (PSDA) và Đại số nâng cao (PAM).',
    words: dedupeWords([
      "association", "causation", "complement", "correlation", "data", "distribution", "empirical", "survey", "frequency", "inference",
      "quantitative", "mean", "median", "mode", "model", "outcome", "outlier", "trend", "permutation", "plot",
      "population", "probability", "statistics", "randomization", "simulation",
      "asymptote", "composite", "dimension", "direction", "domain", "exponential", "intercept", "intersection", "inverse", "magnitude",
      "parameter", "period", "periodic", "periodicity", "quadratic", "rate", "recursive", "table", "vector", "velocity"
    ])
  },
  {
    id: 'core_v03', level: 'CORE', sessionNumber: 3, group: 'Math SAT', category: 'math', sessionType: 'standard',
    badge: 'Vocabulary 3', title: 'Math — Additional Topics in Math (List 1–2)',
    subListsMatched: 'Additional Topics in Math, List 1 (22) + Additional Topics in Math, List 2 (22)',
    homeworkNote: 'Thuộc thuật ngữ Hình học & Lượng giác SAT (Additional Topics).',
    words: dedupeWords([
      "acute", "area", "bisect", "congruent", "cylinder", "degree", "diameter", "ellipse", "hyperbola", "hypotenuse",
      "isosceles", "obtuse", "perimeter", "prism", "pyramid", "radius", "rectangle", "scalene", "symmetry", "theorem",
      "trapezoid", "volume",
      "altitude", "angle", "arc", "chord", "circumference", "circumscribe", "cone", "diagonal", "equidistant", "hexagon",
      "parallel", "parallelogram", "perpendicular", "polygon", "postulate", "proportion", "ratio", "rotation", "sphere", "tangent",
      "triangle", "vertex"
    ])
  },
  {
    id: 'core_v04', level: 'CORE', sessionNumber: 4, group: 'Language of the Test', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 4', title: 'Language of the Test (Week 1–2)',
    subListsMatched: 'Language of the Test - Week 1 (25) + Week 2 (24 unique; lọc trùng "character")',
    homeworkNote: 'Nắm vững thuật ngữ ra đề SAT (câu hỏi, chỉ dẫn và đáp án).',
    words: dedupeWords([
      "context", "argument", "claim", "counterargument", "evidence", "rhetorical", "appeal", "data", "graph", "table",
      "author", "narrator", "perspective", "explicit", "implicit", "allude", "imply", "infer", "foreshadow", "hypothesis",
      "capture", "characterize", "item", "summarize", "analyze",
      "purpose", "focus", "central", "point of view", "emphasize", "highlight", "underscore", "adapt", "validate", "address",
      "refer", "cite", "tone", "character", "suggest", "suggestion", "reinforce", "restate", "develop", "convey",
      "advance", "elaborate", "comparison", "contrast"
    ])
  },
  {
    id: 'core_v05', level: 'CORE', sessionNumber: 5, group: 'Language of the Test', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 5', title: 'Language of the Test (Week 3–4)',
    subListsMatched: 'Language of the Test - Week 3 (25) + Week 4 (25)',
    homeworkNote: 'Nắm vững các động từ phân tích lập luận và dẫn chứng trên bài thi SAT.',
    words: dedupeWords([
      "passage", "shift", "primarily", "primary", "argue", "controversy", "support", "analysis", "contradict", "refute",
      "consistent", "reflect", "reflection", "criticize", "critique", "demonstrate", "illustrate", "confirm", "motivation", "motive",
      "percent", "percentage", "dictate", "clarify", "conclusion",
      "disagree", "introduce", "explain", "explanation", "information", "fact", "factor", "define", "predict", "challenge",
      "compare", "likely", "paragraph", "include", "example", "emotion", "experiment", "identify", "relationship", "yield",
      "phrase", "value", "describe", "description", "difference"
    ])
  },
  {
    id: 'core_v06', level: 'CORE', sessionNumber: 6, group: 'Language of the Test', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 6', title: 'Language of the Test (Week 5–6)',
    subListsMatched: 'Language of the Test - Week 5 (25) + Week 6 (25)',
    homeworkNote: 'Hoàn thiện 150 từ khóa Language of the Test để đọc hiểu chính xác yêu cầu đề.',
    words: dedupeWords([
      "similar", "option", "reveal", "examine", "counter", "propose", "narrative", "graphic", "expose", "contend",
      "provide", "tend", "evaluate", "concept", "dispute", "determine", "intention", "indicate", "discuss", "discussion",
      "abstract", "previous", "accomplish", "vary", "assumption",
      "mimic", "distinct", "interpret", "establish", "trait", "theory", "development", "favor", "influence", "accompanying",
      "function", "significant", "hypothetical", "principle", "stance", "mention", "evoke", "pattern", "supplementary", "portray",
      "possess", "empirical", "symbolic", "substantiate", "figurative"
    ])
  },
  {
    id: 'core_v07', level: 'CORE', sessionNumber: 7, group: 'Grade 10', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 7', title: 'Grade 10 — List 1',
    subListsMatched: '120 Words Every 10th Grader Should Know — List 1 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và luyện đặt câu ví dụ cho 20 từ Grade 10 List 1.',
    words: dedupeWords([
      "acquiesce", "ardent", "bravado", "complacent", "conscientious", "cynicism", "docile", "err", "frivolous", "frugal",
      "inept", "meander", "mnemonic", "ostentatious", "palpable", "pervade", "repudiate", "slovenly", "supersede", "vanquish"
    ])
  },
  {
    id: 'core_v08', level: 'CORE', sessionNumber: 8, group: 'Grade 10', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 8', title: 'Grade 10 — List 2',
    subListsMatched: '120 Words Every 10th Grader Should Know — List 2 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và làm đủ 3 tầng Tháp Kiến Thức cho Grade 10 List 2.',
    words: dedupeWords([
      "aggregate", "arduous", "cacophony", "conceive", "contemptuous", "dilapidated", "effervescent", "erudite", "fervent", "incongruous",
      "iniquity", "lucrative", "myriad", "ostracize", "pertinent", "quandary", "rescind", "surmise", "tactful", "vehement"
    ])
  },
  {
    id: 'core_v09', level: 'CORE', sessionNumber: 9, group: 'Grade 10', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 9', title: 'Grade 10 — List 3',
    subListsMatched: '120 Words Every 10th Grader Should Know — List 3 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và làm Mini-Test tổng hợp sau khi tra Grade 10 List 3.',
    words: dedupeWords([
      "adulterate", "ascertain", "cajole", "condescend", "copious", "corroborate", "dictum", "egalitarian", "exaltation", "fortuitous",
      "imperious", "insinuate", "mutinous", "prevailing", "punctilious", "rapport", "scrutinize", "taciturn", "ungainly", "vilify"
    ])
  },
  {
    id: 'core_v10', level: 'CORE', sessionNumber: 10, group: 'Grade 10', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 10', title: 'Grade 10 — List 4',
    subListsMatched: '120 Words Every 10th Grader Should Know — List 4 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và chú ý bẫy từ dễ nhầm lẫn trong Grade 10 List 4.',
    words: dedupeWords([
      "amenable", "barrage", "candor", "conflagration", "deleterious", "elucidate", "exemplary", "gesticulate", "impervious", "insipid",
      "lucid", "magnanimous", "misgiving", "penitent", "prudent", "reprehensible", "umbrage", "uncouth", "unilateral", "vindicate"
    ])
  },
  {
    id: 'core_v11', level: 'CORE', sessionNumber: 11, group: 'Grade 10', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 11', title: 'Grade 10 — List 5',
    subListsMatched: '120 Words Every 10th Grader Should Know — List 5 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và luyện đặt câu chủ động cho Grade 10 List 5.',
    words: dedupeWords([
      "antipathy", "boisterous", "cantankerous", "conformity", "covet", "discern", "endear", "expedite", "fawning", "hegemony",
      "intermittent", "morbid", "odious", "permeate", "prodigious", "reprimand", "sojourn", "tractable", "unobtrusive", "whimsical"
    ])
  },
  {
    id: 'core_v12', level: 'CORE', sessionNumber: 12, group: 'Grade 10', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 12', title: 'Grade 10 — List 6',
    subListsMatched: '120 Words Every 10th Grader Should Know — List 6 (20)',
    homeworkNote: 'Hoàn tất bộ 120 từ Grade 10 và làm Mini-Test kiểm tra độ thuộc.',
    words: dedupeWords([
      "apprehensive", "buttress", "cleave", "congenial", "crestfallen", "dissent", "enigmatic", "facilitate", "genial", "indignant",
      "languid", "mitigate", "opulent", "pious", "procure", "reproach", "stoic", "trepidation", "unscrupulous", "zealot"
    ])
  },
  {
    id: 'core_v13', level: 'CORE', sessionNumber: 13, group: 'Grade 11', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 13', title: 'Grade 11 — List 1',
    subListsMatched: '120 Words Every 11th Grader Should Know — List 1 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và từ đồng nghĩa cho Grade 11 List 1.',
    words: dedupeWords([
      "accost", "ambivalent", "austere", "brevity", "censure", "compulsory", "didactic", "digress", "elicit", "faction",
      "flagrant", "flippant", "inflection", "laudable", "mortification", "plaintive", "prerogative", "rancor", "satiate", "superfluous"
    ])
  },
  {
    id: 'core_v14', level: 'CORE', sessionNumber: 14, group: 'Grade 11', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 14', title: 'Grade 11 — List 2',
    subListsMatched: '120 Words Every 11th Grader Should Know — List 2 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và làm đủ 3 tầng Tháp Kiến Thức cho Grade 11 List 2.',
    words: dedupeWords([
      "acrid", "ameliorate", "auspicious", "brazen", "circumspect", "dearth", "disparage", "dogmatic", "empirical", "fastidious",
      "goad", "guile", "indoctrinate", "intimate", "nebulous", "portend", "pretext", "rapacious", "scintillating", "tenet"
    ])
  },
  {
    id: 'core_v15', level: 'CORE', sessionNumber: 15, group: 'Grade 11', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 15', title: 'Grade 11 — List 3',
    subListsMatched: '120 Words Every 11th Grader Should Know — List 3 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và luyện đặt câu ví dụ cho Grade 11 List 3.',
    words: dedupeWords([
      "anachronistic", "ardor", "asunder", "bequeath", "credulous", "demure", "discourse", "duplicity", "enmity", "felicity",
      "implacable", "inordinate", "interdict", "jaunty", "pall", "precarious", "profane", "rapt", "scruple", "usurpation"
    ])
  },
  {
    id: 'core_v16', level: 'CORE', sessionNumber: 16, group: 'Grade 11', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 16', title: 'Grade 11 — List 4',
    subListsMatched: '120 Words Every 11th Grader Should Know — List 4 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và cảnh báo bẫy dễ nhầm cho Grade 11 List 4.',
    words: dedupeWords([
      "admonish", "approbation", "avarice", "buffet", "consign", "deplorable", "dote", "ebullience", "expostulate", "germane",
      "gilded", "impertinence", "inclement", "livid", "pallor", "precept", "propensity", "relegate", "spurn", "vex"
    ])
  },
  {
    id: 'core_v17', level: 'CORE', sessionNumber: 17, group: 'Grade 11', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 17', title: 'Grade 11 — List 5',
    subListsMatched: '120 Words Every 11th Grader Should Know — List 5 (20)',
    homeworkNote: 'Học nghĩa SAT, sắc thái và làm Mini-Test sau khi tra Grade 11 List 5.',
    words: dedupeWords([
      "acrimonious", "affable", "belie", "cadence", "contend", "derision", "disseminate", "edict", "extraneous", "hiatus",
      "imbue", "invective", "languorous", "lurid", "partisan", "precipitate", "provincial", "sagacious", "stolid", "visage"
    ])
  },
  {
    id: 'core_v18', level: 'CORE', sessionNumber: 18, group: 'Grade 11', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 18', title: 'Grade 11 — List 6',
    subListsMatched: '120 Words Every 11th Grader Should Know — List 6 (20)',
    homeworkNote: 'Hoàn tất bộ 120 từ Grade 11 và ôn lại các từ sắc thái tiêu cực dễ nhầm.',
    words: dedupeWords([
      "allay", "asinine", "bemused", "castigate", "contrive", "despotic", "doggedly", "egregious", "exude", "forbear",
      "ignominious", "indolent", "irascible", "morose", "pecuniary", "predilection", "pugnacious", "reproof", "stupor", "viscous"
    ])
  },
  {
    id: 'core_v19', level: 'CORE', sessionNumber: 19, group: 'Tổng ôn & Archaic', category: 'general', sessionType: 'review',
    badge: 'Vocabulary 19', title: 'Tổng ôn Phần 1 (Math + Language of the Test + Grade 10)',
    subListsMatched: 'review — Tự động tổng hợp 25 từ hay sai/ngẫu nhiên từ Level Core Vocab 1–12',
    homeworkNote: 'Lọc 25 từ hay quên nhất từ Math, Language of the Test và Grade 10 để đặt câu ví dụ.',
    reviewConfig: { sourceLevel: 'CORE', fromSession: 1, toSession: 12, count: 25, priorityCategories: [] },
    words: []
  },
  {
    id: 'core_v20', level: 'CORE', sessionNumber: 20, group: 'Tổng ôn & Archaic', category: 'archaic', sessionType: 'hybrid',
    badge: 'Vocabulary 20', title: 'Tổng ôn Grade 11 + 22 từ Archaic English',
    subListsMatched: 'Import trực tiếp 22 từ Archaic English (đã chuẩn hóa sẵn) + Ôn 25 từ Grade 11 (V13–V18)',
    homeworkNote: 'Kết hợp ôn 25 từ hay quên nhất từ Grade 11 (Vocabulary 13–18) và thuộc 22 từ Archaic English.',
    reviewConfig: { sourceLevel: 'CORE', fromSession: 13, toSession: 18, count: 25, priorityCategories: [] },
    words: ARCHAIC_ENGLISH_PRESETS.map((a) => a.word)
  },

  // ===================== KHÓA LEVEL B (20 BUỔI) =====================
  {
    id: 'b_v01', level: 'B', sessionNumber: 1, group: 'Capture Tone', category: 'tone', sessionType: 'standard',
    badge: 'Vocabulary 1', title: 'Words to Capture Tone — Week 1',
    subListsMatched: 'Words to Capture Tone - Week 1 (25)',
    homeworkNote: 'Nắm chắc sắc thái (+ / - / 0) của 25 từ chỉ giọng điệu tác giả tuần 1.',
    words: dedupeWords([
      "optimistic", "pessimistic", "neutral", "ambivalence", "frank", "indignant", "empathetic", "appreciation", "critical", "scornful",
      "disdain", "provocative", "hostile", "advocate", "amusement", "sympathetic", "affection", "reverent", "mocking", "resignation",
      "incredulous", "caustic", "elegiac", "vehement", "traditional"
    ])
  },
  {
    id: 'b_v02', level: 'B', sessionNumber: 2, group: 'Capture Tone', category: 'tone', sessionType: 'standard',
    badge: 'Vocabulary 2', title: 'Words to Capture Tone — Week 2',
    subListsMatched: 'Words to Capture Tone - Week 2 (25)',
    homeworkNote: 'Phân biệt rõ sắc thái mỉa mai, chân thành, thù địch trong nhóm Tone Week 2.',
    words: dedupeWords([
      "dubious", "foreboding", "malicious", "callous", "dismay", "rejection", "superior", "patronizing", "candor", "contradictory",
      "averse", "disgust", "genuine", "sincere", "enthusiastic", "puerile", "idealistic", "conciliatory", "jovial", "witty",
      "derisive", "morose", "bellicose", "sardonic", "dire"
    ])
  },
  {
    id: 'b_v03', level: 'B', sessionNumber: 3, group: 'Capture Tone', category: 'tone', sessionType: 'standard',
    badge: 'Vocabulary 3', title: 'Words to Capture Tone — Week 3',
    subListsMatched: 'Words to Capture Tone - Week 3 (25)',
    homeworkNote: 'Chú ý các từ dễ nhầm sắc thái như sanguine, cavalier, flippant, irreverent.',
    words: dedupeWords([
      "negative", "positive", "sanguine", "grave", "somber", "serious", "placid", "severe", "imposing", "outspoken",
      "scandalous", "sinister", "methodical", "momentous", "heroic", "audacious", "curious", "bitter", "insolent", "dejected",
      "smug", "cavalier", "irreverent", "flippant", "vexed"
    ])
  },
  {
    id: 'b_v04', level: 'B', sessionNumber: 4, group: 'Capture Tone', category: 'tone', sessionType: 'standard',
    badge: 'Vocabulary 4', title: 'Words to Capture Tone — Week 4',
    subListsMatched: 'Words to Capture Tone - Week 4 (25)',
    homeworkNote: 'Phân biệt nhóm từ gay gắt (contentious, rancorous, vituperative) và nhún nhường (deference, obsequious).',
    words: dedupeWords([
      "intense", "engaging", "exuberant", "fleeting", "jealous", "petulant", "ambitious", "reckless", "undermine", "deference",
      "disparagement", "obstinate", "opposition", "quarrelsome", "contentious", "rancorous", "vituperative", "receptive", "reluctant", "seductive",
      "pernicious", "ominous", "anxiety", "obsequious", "domination"
    ])
  },
  {
    id: 'b_v05', level: 'B', sessionNumber: 5, group: 'Capture Tone', category: 'tone', sessionType: 'standard',
    badge: 'Vocabulary 5', title: 'Words to Capture Tone — Week 5',
    subListsMatched: 'Words to Capture Tone - Week 5 (25)',
    homeworkNote: 'Ghi nhớ nghĩa SAT của reservation (sự dè dặt), brash, brusque, candid, irate.',
    words: dedupeWords([
      "eager", "emphasize", "persuasive", "pervasive", "intentional", "motivated", "perceptive", "reservation", "unanticipated", "unprecedented",
      "hollow", "superficial", "brash", "brusque", "tactful", "passive", "agitated", "apprehensive", "timid", "candid",
      "console", "irate", "inflammatory", "inquisitive", "elated"
    ])
  },
  {
    id: 'b_v06', level: 'B', sessionNumber: 6, group: 'Capture Tone', category: 'tone', sessionType: 'standard',
    badge: 'Vocabulary 6', title: 'Words to Capture Tone — Week 6',
    subListsMatched: 'Words to Capture Tone - Week 6 (25)',
    homeworkNote: 'Hoàn thiện bộ Words to Capture Tone Week 1–6; chú ý novel (mới lạ), tentative, condescending.',
    words: dedupeWords([
      "insincere", "artificial", "novel", "rigid", "stability", "tentative", "assertion", "concern", "despair", "solidarity",
      "imprudent", "aggravated", "astonishment", "coarse", "creative", "ecstatic", "fanciful", "hopeful", "inspiring", "judgmental",
      "objective", "urgency", "condescending", "crude", "lyrical"
    ])
  },
  {
    id: 'b_v07', level: 'B', sessionNumber: 7, group: 'Multiple-Meaning', category: 'multiple_meaning', sessionType: 'standard',
    badge: 'Vocabulary 7', title: 'Multiple-Meaning Words (Phần 1–2)',
    subListsMatched: 'Multiple-Meaning Words: Week 1 (25) + Week 2 (25)',
    homeworkNote: 'Lọc các từ chưa biết/dễ nhầm trong 4 đáp án nửa đầu phiếu Words in Context - Full.',
    words: dedupeWords([
      "raise", "support", "release", "sound", "delivery", "figure", "trace", "base", "casual", "dull",
      "center", "secure", "settle", "level", "review", "crash", "discharge", "pitch", "bound", "lapse",
      "scratch", "blast", "render", "scale", "fresh",
      "split", "decline", "plot", "advance", "right", "upset", "occupy", "project", "stall", "complete",
      "tender", "patch", "subject", "command", "trade", "register", "stroke", "absorb", "obscure", "critical",
      "withdraw", "passage", "substantial", "issue", "swallow"
    ])
  },
  {
    id: 'b_v08', level: 'B', sessionNumber: 8, group: 'Multiple-Meaning', category: 'multiple_meaning', sessionType: 'standard',
    badge: 'Vocabulary 8', title: 'Multiple-Meaning Words (Phần 3–4)',
    subListsMatched: 'Multiple-Meaning Words: Week 3 (25) + Week 4 (25)',
    homeworkNote: 'Lọc các từ chưa biết/dễ nhầm trong 4 đáp án nửa sau phiếu Words in Context - Full.',
    words: dedupeWords([
      "draft", "model", "source", "range", "value", "slack", "awkward", "bond", "expose", "solid",
      "address", "delicacy", "positive", "assume", "character", "throw", "raw", "application", "deliver", "discipline",
      "image", "represent", "bind", "charm", "connect",
      "determine", "grim", "pattern", "recognize", "scan", "severe", "state", "straight", "active", "execute",
      "pose", "process", "contain", "thin", "simple", "style", "bother", "crude", "depress", "forge",
      "grace", "resolution", "store", "accept", "clip"
    ])
  },
  {
    id: 'b_v09', level: 'B', sessionNumber: 9, group: 'Multiple-Meaning', category: 'multiple_meaning', sessionType: 'standard',
    badge: 'Vocabulary 9', title: 'Multiple-Meaning Words (Phần 5–6)',
    subListsMatched: 'Multiple-Meaning Words: Week 5 (25) + Week 6 (25)',
    homeworkNote: 'Phiếu Central Claim — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "direction", "compound", "cultivate", "dim", "observe", "sanction", "serious", "suffer", "account", "channel",
      "compose", "exposure", "hearty", "involve", "tone", "recognition", "sensitive", "shine", "sight", "mount",
      "agitate", "condition", "convert", "defend", "development",
      "faith", "grievous", "heave", "weigh", "relation", "relief", "generation", "neutral", "suspend", "waver",
      "absolute", "arise", "buckle", "claim", "commit", "extension", "provide", "reflection", "service", "subdued",
      "dissolve", "expression", "foundation", "medium", "wake"
    ])
  },
  {
    id: 'b_v10', level: 'B', sessionNumber: 10, group: 'Multiple-Meaning', category: 'multiple_meaning', sessionType: 'standard',
    badge: 'Vocabulary 10', title: 'Multiple-Meaning Words (Phần 7–8)',
    subListsMatched: 'Multiple-Meaning Words: Week 7 (25) + Week 8 (25)',
    homeworkNote: 'Phiếu Text Purpose — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "affect", "desolate", "term", "transparent", "venture", "sheer", "acute", "bearing", "concentration", "difference",
      "formula", "insensible", "launch", "mass", "ripe", "clap", "bleak", "cross", "fortune", "nasty",
      "precipitate", "shaft", "smother", "bolt", "response",
      "examination", "grind", "plane", "commission", "court", "dependent", "digest", "fallen", "host", "invest",
      "situation", "blunt", "anticipate", "cleave", "curious", "depart", "scrupulous", "credit", "emit", "margin",
      "apparent", "core", "dominant", "impertinent", "intense"
    ])
  },
  {
    id: 'b_v11', level: 'B', sessionNumber: 11, group: 'Grade 12', category: 'grade12', sessionType: 'standard',
    badge: 'Vocabulary 11', title: 'Grade 12 — List 1',
    subListsMatched: '120 Words Every 12th Grader Should Know — List 1 (20)',
    homeworkNote: 'Phiếu Inferences LV1 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "abject", "avail", "capitulate", "cursory", "deference", "discrete", "ephemeral", "errant", "expedient", "gratuitous",
      "inimical", "levity", "peremptory", "poignant", "purport", "reticent", "sinewy", "sublime", "tenuous", "venerable"
    ])
  },
  {
    id: 'b_v12', level: 'B', sessionNumber: 12, group: 'Grade 12', category: 'grade12', sessionType: 'standard',
    badge: 'Vocabulary 12', title: 'Grade 12 — List 2',
    subListsMatched: '120 Words Every 12th Grader Should Know — List 2 (20)',
    homeworkNote: 'Phiếu Inferences LV2 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "arbitrary", "banal", "capricious", "conjecture", "decorous", "embroil", "edification", "esoteric", "fitful", "garish",
      "hackneyed", "obsequious", "perfunctory", "prevaricate", "sagacity", "sordid", "strident", "supercilious", "torpor", "vestige"
    ])
  },
  {
    id: 'b_v13', level: 'B', sessionNumber: 13, group: 'Grade 12', category: 'grade12', sessionType: 'standard',
    badge: 'Vocabulary 13', title: 'Grade 12 — List 3',
    subListsMatched: '120 Words Every 12th Grader Should Know — List 3 (20)',
    homeworkNote: 'Phiếu Inferences LV3 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "alacrity", "bearing", "circuitous", "conciliatory", "consternation", "diffident", "enjoin", "estimable", "forbearance", "iconoclast",
      "lassitude", "obstreperous", "pique", "profligate", "quotidian", "rancorous", "specious", "supplication", "trite", "vicarious"
    ])
  },
  {
    id: 'b_v14', level: 'B', sessionNumber: 14, group: 'Grade 12', category: 'grade12', sessionType: 'standard',
    badge: 'Vocabulary 14', title: 'Grade 12 — List 4',
    subListsMatched: '120 Words Every 12th Grader Should Know — List 4 (20)',
    homeworkNote: 'Phiếu Command of Evidence LV1 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "assiduous", "bode", "circumvent", "cogent", "deign", "disingenuous", "euphemism", "fractious", "impute", "inured",
      "obeisance", "officious", "pedantic", "propriety", "recalcitrant", "sanguine", "scrupulous", "surreptitious", "vicissitude", "willful"
    ])
  },
  {
    id: 'b_v15', level: 'B', sessionNumber: 15, group: 'Grade 12', category: 'grade12', sessionType: 'standard',
    badge: 'Vocabulary 15', title: 'Grade 12 — List 5',
    subListsMatched: '120 Words Every 12th Grader Should Know — List 5 (20)',
    homeworkNote: 'Phiếu Command of Evidence LV2 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "assuage", "brandish", "contingent", "contrite", "disabuse", "dissemble", "epithet", "exhort", "inculcate", "mollify",
      "ornery", "posterity", "prosaic", "redolent", "repose", "sedulous", "spurious", "tacit", "vacillate", "wanton"
    ])
  },
  {
    id: 'b_v16', level: 'B', sessionNumber: 16, group: 'Grade 12', category: 'grade12', sessionType: 'standard',
    badge: 'Vocabulary 16', title: 'Grade 12 — List 6',
    subListsMatched: '120 Words Every 12th Grader Should Know — List 6 (20)',
    homeworkNote: 'Phiếu Command of Evidence LV3 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "austerity", "canvass", "commensurate", "countenance", "demur", "deprecate", "dissolute", "equivocal", "exigent", "garrulous",
      "inextricable", "nascent", "precocious", "presentiment", "prostrate", "sidle", "solicitous", "temerity", "upbraid", "vapid"
    ])
  },
  {
    id: 'b_v17', level: 'B', sessionNumber: 17, group: 'Văn học & Đã thi', category: 'general', sessionType: 'standard',
    badge: 'Vocabulary 17', title: 'Reading: Literature — Introductory',
    subListsMatched: 'Reading: Literature - Introductory (167 từ — tự chia cụm 25 từ/lần học)',
    homeworkNote: 'Ôn lại 22 từ Archaic English từ Level Core.',
    words: dedupeWords([
      "action", "adaptation", "adventure", "alliteration", "allude", "antonym", "author", "autobiography", "background knowledge", "biography",
      "cause", "chapter", "character", "characteristic", "characterization", "characterize", "compare", "conflict", "context", "contradiction",
      "contrast", "description", "detail", "dialogue", "document", "drama", "dramatic", "dramatic irony", "dramatic work", "effect",
      "emphasize", "ending", "entertain", "epilogue", "episode", "essay", "event", "evidence", "exaggerate", "expository",
      "expression", "fable", "fact", "fairy tale", "fantasy", "fiction", "fictional", "figurative", "first person", "folktale",
      "foreshadow", "form", "genre", "glossary", "graphics", "heading", "hero", "heroine", "historical", "homophone",
      "humor", "humorous", "illustration", "illustrator", "infer", "inference", "inform", "informal", "information", "interpret",
      "legend", "line", "literal", "literary", "literature", "lyrical", "meaning", "metaphor", "meter", "mood",
      "moral", "multimedia", "mystery", "myth", "mythology", "narrate", "narration", "narrative", "narrator", "nonfiction",
      "novel", "onomatopoeia", "opinion", "oral", "paragraph", "paraphrase", "passage", "pattern", "persuade", "play",
      "plot", "poem", "poet", "poetry", "point of view", "predict", "prediction", "prefix", "print", "problem",
      "prose", "proverb", "punctuation", "purpose", "quest", "quote", "reader", "realism", "recur", "repetition",
      "represent", "rhyme", "rhythm", "root", "scene", "script", "sensory", "sentence", "sequence", "setting",
      "short story", "similar", "similarity", "simile", "solution", "sound effect", "speech", "stage direction", "stanza", "story",
      "structure", "style", "subject matter", "suffix", "summarize", "summary", "support", "syllable", "synonym", "tall tale",
      "text", "theme", "third person", "title", "title page", "tone", "topic", "trait", "transition", "type",
      "verbal", "verse", "version", "villain", "visualize", "vocabulary", "voice"
    ])
  },
  {
    id: 'b_v18', level: 'B', sessionNumber: 18, group: 'Văn học & Đã thi', category: 'hard_sat', sessionType: 'standard',
    badge: 'Vocabulary 18', title: 'Từ vựng đã thi SAT thật (Phần 1: Từ 1–21)',
    subListsMatched: 'Import trực tiếp — 21 từ tần suất cao đã thi SAT thật (Phần 1)',
    homeworkNote: 'Phiếu Cross-Text Connections LV1 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "steering", "fusion", "dismissal", "prolonged", "soothe", "revolt", "vindicate", "illusory", "meticulous", "pristine",
      "engender", "pervasive", "assertive", "endure", "precede", "accentuate", "eccentric", "meager", "imperative", "hideous",
      "abruptly"
    ])
  },
  {
    id: 'b_v19', level: 'B', sessionNumber: 19, group: 'Văn học & Đã thi', category: 'hard_sat', sessionType: 'standard',
    badge: 'Vocabulary 19', title: 'Từ vựng đã thi SAT thật (Phần 2: Từ 22–42)',
    subListsMatched: 'Import trực tiếp — 21 từ tần suất cao đã thi SAT thật (Phần 2)',
    homeworkNote: 'Phiếu Cross-Text Connections LV2 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "supplant", "venerate", "satiate", "petition", "monetize", "induce", "ineluctable", "startle", "tenuous", "buttress",
      "inconsequential", "antagonistic", "deliberation", "vigilance", "cynical", "ineffectual", "precursor", "detractor", "dogmatic", "vacillate",
      "disingenuous"
    ])
  },
  {
    id: 'b_v20', level: 'B', sessionNumber: 20, group: 'Văn học & Đã thi', category: 'general', sessionType: 'review',
    badge: 'Vocabulary 20', title: 'Tổng ôn Level B',
    subListsMatched: 'review — Tự động tổng hợp 28 từ khó/hay sai từ Level B Vocab 1–19 (ưu tiên Tone, Multiple-Meaning, Grade 12)',
    homeworkNote: 'Phiếu Cross-Text Connections LV3 — mỗi đoạn đọc chọn 1–2 từ khó, ghi nghĩa ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    reviewConfig: { sourceLevel: 'B', fromSession: 1, toSession: 19, count: 28, priorityCategories: ['tone', 'multiple_meaning', 'grade12'] },
    words: []
  },

  // ===================== KHÓA LEVEL C (20 BUỔI) =====================
  ...Array.from({ length: 12 }, (_, idx) => {
    const start = idx * 25;
    const end = start + 25;
    return {
      id: `c_v${String(idx + 1).padStart(2, '0')}`,
      level: 'C',
      sessionNumber: idx + 1,
      group: '300 Hard SAT',
      category: 'hard_sat',
      sessionType: 'standard',
      badge: `Vocabulary ${idx + 1}`,
      title: `300 Most Difficult SAT Words (${start + 1}–${end})`,
      subListsMatched: `300 Most Difficult "SAT" Words (191545) — Từ số ${start + 1} đến ${end}`,
      homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
      words: SAT_300_MOST_DIFFICULT.slice(start, end)
    };
  }),
  {
    id: 'c_v13', level: 'C', sessionNumber: 13, group: 'Chuyên ngành', category: 'specialized', sessionType: 'standard',
    badge: 'Vocabulary 13', title: 'KHTN 1: Biology & Chemistry',
    subListsMatched: 'Biology (1520093, 1517208, 1512446) + Chemistry (1560809) — đã lọc trùng',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: LEVEL_C_V13_DATA.words,
    wordTags: LEVEL_C_V13_DATA.wordTags,
    subjectWords: LEVEL_C_V13_DATA.subjectWords,
    missingSources: [
      { tag: 'Biology', label: 'Evolutionary Biology - Introductory', url: 'https://www.vocabulary.com/lists/1513140' }
    ]
  },
  {
    id: 'c_v14', level: 'C', sessionNumber: 14, group: 'Chuyên ngành', category: 'specialized', sessionType: 'standard',
    badge: 'Vocabulary 14', title: 'KHTN 2: Physics, Astronomy & IT',
    subListsMatched: 'Physics (1555218) + Space Science / Astronomy (1430452) — đã lọc trùng',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: LEVEL_C_V14_DATA.words,
    wordTags: LEVEL_C_V14_DATA.wordTags,
    subjectWords: LEVEL_C_V14_DATA.subjectWords,
    missingSources: [
      { tag: 'IT', label: 'Information Technology', url: 'https://www.vocabulary.com/lists/1122440' }
    ]
  },
  {
    id: 'c_v15', level: 'C', sessionNumber: 15, group: 'Chuyên ngành', category: 'specialized', sessionType: 'standard',
    badge: 'Vocabulary 15', title: 'KHXH: History, Politics & Economics',
    subListsMatched: 'History (1537966, 1446568, 1583675) + Politics (136823) + Economics I & II (7712718, 7712730)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: LEVEL_C_V15_DATA.words,
    wordTags: LEVEL_C_V15_DATA.wordTags,
    subjectWords: LEVEL_C_V15_DATA.subjectWords
  },
  {
    id: 'c_v16', level: 'C', sessionNumber: 16, group: 'Chuyên ngành', category: 'specialized', sessionType: 'standard',
    badge: 'Vocabulary 16', title: 'Nhân văn & Địa lý: Psychology, Fine Arts & Geography',
    subListsMatched: 'Geography (1461688, 1571291, 1575098) — đã lọc trùng',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: LEVEL_C_V16_DATA.words,
    wordTags: LEVEL_C_V16_DATA.wordTags,
    subjectWords: LEVEL_C_V16_DATA.subjectWords,
    missingSources: [
      { tag: 'Psychology', label: 'Psychology', url: 'https://www.vocabulary.com/lists/6848845' },
      { tag: 'Fine Arts', label: 'Fine Arts', url: 'https://www.vocabulary.com/lists/2040926' }
    ]
  },
  ...[17, 18, 19, 20].map((num) => ({
    id: `c_v${num}`,
    level: 'C',
    sessionNumber: num,
    group: 'Tự lọc theo đề',
    category: 'hard_sat',
    sessionType: 'custom_submission',
    badge: `Vocabulary ${num}`,
    title: `Từ vựng tự lọc theo đề (Level C — Buổi ${num})`,
    subListsMatched: 'custom_submission — Dán ≥ 20 từ từ đề SAT hoặc ôn ngẫu nhiên kho Level C (V1–V16)',
    homeworkNote: 'Lấy tối thiểu 20 từ vựng mới trong đề được giao và điền vào sheet từ vựng, đầy đủ các cột.',
    reviewConfig: { sourceLevel: 'C', fromSession: 1, toSession: 16, count: 25, priorityCategories: ['hard_sat'] },
    words: []
  })),

  // ===================== KHÓA LEVEL D (20 BUỔI — 1500–1600) =====================
  {
    id: 'd_v01', level: 'D', sessionNumber: 1, group: 'Freakonomics', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 1', title: 'Freakonomics (List 1–3)',
    subListsMatched: 'Freakonomics: Introduction (15) + Chapter 1 (15) + Chapter 2 (15)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "incentive", "ubiquitous", "quell", "quintessential", "indispensable", "incumbent", "formidable", "intrinsically", "appealing", "incidentally",
      "wont", "assessment", "moralist", "innocuous", "impartial",
      "militate", "inscrutable", "circumvent", "tangential", "egregious", "dour", "sacrosanct", "iniquity", "revile", "crucial",
      "collusion", "rife", "corrupt", "intractable", "hector",
      "staunch", "veritable", "dissident", "tenet", "convoluted", "cudgel", "transaction", "parlance", "scenario", "gouge",
      "connote", "decrepit", "discrimination", "paltry", "pragmatist"
    ])
  },
  {
    id: 'd_v02', level: 'D', sessionNumber: 2, group: 'Freakonomics', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 2', title: 'Freakonomics (List 4–6)',
    subListsMatched: 'Freakonomics: Chapter 3 (15) + Chapter 4 (15) + 5–Epilogue (20)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "quiescent", "indignation", "illicit", "susceptible", "unfettered", "anomalous", "enterprise", "rhetoric", "immutable", "mettle",
      "acumen", "panache", "aficionado", "impunity", "exacerbate",
      "grandiose", "commensurate", "cohort", "precipitate", "hypothesis", "recalcitrant", "dearth", "accountability", "panhandle", "panacea",
      "allure", "conducive", "propensity", "quotidian", "causal",
      "stymie", "pathogen", "imminent", "coffer", "chagrin", "facet", "serendipitous", "substantiate", "affluence", "salient",
      "harbinger", "talisman", "conundrum", "proliferation", "accentuate", "Zeitgeist", "discernible", "en masse", "cachet", "bohemian"
    ])
  },
  {
    id: 'd_v03', level: 'D', sessionNumber: 3, group: 'The World Is Flat', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 3', title: 'The World Is Flat (List 1)',
    subListsMatched: 'The World Is Flat: Chapters 1–2 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "esoteric", "arbitrage", "ornery", "induce", "disparage", "glean", "rapacious", "nexus", "locus", "attrition",
      "ubiquity", "ad hoc", "clique", "constraint", "evocative", "integrated", "fastidious", "pundit", "innovation", "discrete",
      "egregious", "languish", "contentious", "scurrilous", "deference", "litigious", "drudge", "parlance", "conflate", "burgeon",
      "prosperity", "exacerbate", "ambivalent", "insular", "discriminating", "stodgy", "innocuous", "parity", "foist", "euphemistic"
    ])
  },
  {
    id: 'd_v04', level: 'D', sessionNumber: 4, group: 'The World Is Flat', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 4', title: 'The World Is Flat (List 2)',
    subListsMatched: 'The World Is Flat: Chapters 3–4 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "accrue", "inert", "productivity", "precedent", "cadre", "consortium", "collaborative", "node", "deliberation", "cohort",
      "etiquette", "solicitous", "tout", "flux", "inexorable", "incisive", "venerable", "ossify", "profane", "exploitation",
      "chagrin", "clime", "capitulate", "bourgeois", "proletarian", "disparate", "glib", "debunk", "revamp", "hegemony",
      "barrier", "lucrative", "scour", "relentless", "deregulation", "debacle", "proprietary", "lament", "mores", "friction"
    ])
  },
  {
    id: 'd_v05', level: 'D', sessionNumber: 5, group: 'The World Is Flat', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 5', title: 'The World Is Flat (List 3)',
    subListsMatched: 'The World Is Flat: Chapters 5–9 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "stipulate", "fungible", "mundane", "lexicon", "vestigial", "atrophy", "algorithm", "panacea", "credible", "leaven",
      "empathy", "quotidian", "precipitous", "doggedly", "decline", "dissolute", "squander", "complacency", "confluence", "subsistence",
      "putative", "commensurate", "flimsy", "acrimony", "rote", "adage", "lilt", "egalitarian", "galvanize", "welter",
      "pension", "essential", "clout", "reliant", "intrinsically", "upbraid", "comport", "clarity", "tenuous", "unfettered"
    ])
  },
  {
    id: 'd_v06', level: 'D', sessionNumber: 6, group: 'The World Is Flat', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 6', title: 'The World Is Flat (List 4)',
    subListsMatched: 'The World Is Flat: Chapters 10–11 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "decisive", "privatization", "ideology", "teeming", "poverty", "abscond", "collateral", "onerous", "austerity", "tenacity",
      "salient", "solidarity", "anathema", "motto", "infidel", "laissez faire", "pragmatism", "venal", "constituency", "aggregate",
      "reform", "mitigate", "malign", "impact", "nascent", "coincide", "paradigm", "derisive", "inveterate", "specter",
      "critique", "stagnation", "facilitate", "implication", "disseminate", "niche", "interdisciplinary", "ambitious", "inkling", "commodity"
    ])
  },
  {
    id: 'd_v07', level: 'D', sessionNumber: 7, group: 'The World Is Flat', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 7', title: 'The World Is Flat (List 5)',
    subListsMatched: 'The World Is Flat: Chapter 13–Conclusion (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "juggernaut", "diaspora", "crass", "cornucopia", "adduce", "enclave", "contingent", "gumption", "elicit", "entrepreneur",
      "circumvent", "advocacy", "polemicist", "vitriolic", "cull", "vanguard", "populism", "sustained", "expiate", "intuit",
      "decadence", "adherent", "privation", "supplant", "humiliation", "earmark", "pretext", "equivocal", "deterrent", "urbanization",
      "indoctrinate", "boon", "propaganda", "exhort", "panoply", "proliferation", "deft", "arbitrary", "nurture", "stave off"
    ])
  },
  {
    id: 'd_v08', level: 'D', sessionNumber: 8, group: 'Class Matters', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 8', title: 'Class Matters (List 1)',
    subListsMatched: 'Class Matters: Chapters 1–5 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "integrated", "mobility", "elusive", "impoverished", "adversity", "gender", "heterogeneous", "ironic", "exemplar", "trajectory",
      "disparity", "turbulence", "synonymous", "regale", "hypertension", "autonomy", "affluent", "catheter", "triage", "palpitation",
      "gregarious", "ramshackle", "stanchion", "compliant", "cessation", "nicotine", "proxy", "stipend", "nuance", "oblivious",
      "implode", "abhorrent", "inept", "immorality", "guileless", "intercede", "inoculate", "demographic", "prosper", "wherewithal"
    ])
  },
  {
    id: 'd_v09', level: 'D', sessionNumber: 9, group: 'Class Matters', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 9', title: 'Class Matters (List 2)',
    subListsMatched: 'Class Matters: Chapters 6–10 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "hamlet", "prestigious", "genteel", "petite", "alumnus", "replicate", "rarefied", "chancellor", "wend", "ghetto",
      "befuddle", "pendulum", "reprise", "paparazzo", "illiterate", "clientele", "influx", "ancestry", "assimilation", "pamper",
      "compatriot", "squander", "commensurate", "amnesty", "replenish", "totem", "emulate", "plummet", "vestige", "purveyor",
      "artisan", "prosaic", "nomad", "converge", "stratified", "pedigree", "contender", "transient", "affable", "grueling"
    ])
  },
  {
    id: 'd_v10', level: 'D', sessionNumber: 10, group: 'Class Matters', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 10', title: 'Class Matters (List 3)',
    subListsMatched: 'Class Matters: Chapters 11–15 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "tectonic", "amass", "enclave", "lethal", "accoutrement", "tableau", "insular", "tycoon", "ambivalence", "ethos",
      "harbinger", "couture", "assiduously", "homogenous", "larceny", "replete", "mogul", "pittance", "monogram", "dismissive",
      "meritocracy", "demarcation", "beleaguer", "equitable", "permeable", "enunciate", "circuitous", "naivete", "cadaver", "putative",
      "viable", "manifestation", "apartheid", "verboten", "aesthetics", "apocryphal", "narcissism", "ameliorate", "pariah", "trauma"
    ])
  },
  {
    id: 'd_v11', level: 'D', sessionNumber: 11, group: 'Chimpanzees', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 11', title: 'My Life with the Chimpanzees (List 1–2)',
    subListsMatched: 'My Life with the Chimpanzees: Chapters 1–3 (25) + Chapter 4 (25)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "protrude", "strut", "domestic", "clamber", "graze", "placidly", "ration", "conservatory", "bridle", "halter",
      "groom", "plait", "pram", "bleak", "bound", "smattering", "spire", "sermon", "shorthand", "bookkeeping",
      "spastic", "ward", "punt", "deftly", "fare",
      "apartheid", "port", "fringe", "canter", "anthropologist", "paleontologist", "strew", "missionary", "accordance", "initiation",
      "expedition", "bygone", "squabble", "implement", "relic", "crude", "primitive", "remote", "undergrowth", "consolation",
      "gourd", "conventional", "lore", "vain", "defiantly"
    ])
  },
  {
    id: 'd_v12', level: 'D', sessionNumber: 12, group: 'Chimpanzees', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 12', title: 'My Life with the Chimpanzees (List 3–4)',
    subListsMatched: 'My Life with the Chimpanzees: Chapters 5–7 (25) + Chapters 8–11 (20)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "colonial", "venture", "drab", "poacher", "impale", "shingle", "ranger", "foliage", "nocturnal", "loom",
      "vigil", "lush", "bristle", "impetuous", "bulbous", "suitor", "baron", "dominant", "pelt", "veranda",
      "skulk", "scavenge", "clan", "plume", "slew",
      "retaliate", "wean", "sparse", "tolerant", "instinctive", "precocious", "ploy", "treacherous", "sheer", "chrysalis",
      "brood", "ecologist", "anesthetic", "standoffish", "deforestation", "buffet", "noble", "incidentally", "conservation", "frill"
    ])
  },
  {
    id: 'd_v13', level: 'D', sessionNumber: 13, group: 'Harnessed the Wind', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 13', title: 'The Boy Who Harnessed the Wind (List 1)',
    subListsMatched: 'The Boy Who Harnessed the Wind: Prologue–Chapter 2 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "crude", "grove", "forsake", "maize", "heave", "compensate", "wreak", "renowned", "swath", "thriving",
      "chisel", "initiate", "strut", "potent", "delinquent", "strife", "prevail", "thatch", "exploit", "pith",
      "grievance", "intervention", "encroach", "ferment", "ideal", "chassis", "fleet", "tuber", "missionary", "endure",
      "estranged", "composed", "gush", "indulge", "expanse", "clan", "squabble", "bulge", "neutralize", "tethered"
    ])
  },
  {
    id: 'd_v14', level: 'D', sessionNumber: 14, group: 'Harnessed the Wind', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 14', title: 'The Boy Who Harnessed the Wind (List 2)',
    subListsMatched: 'The Boy Who Harnessed the Wind: Chapters 3–5 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "tuberculosis", "heed", "substantial", "subsidy", "fend", "bleat", "outwit", "virtue", "chaff", "perforate",
      "whittle", "keen", "strew", "lurid", "entrails", "gospel", "transistor", "solder", "sustenance", "yield",
      "potable", "makeshift", "practically", "implement", "stunt", "brittle", "dynamo", "turbine", "dredge", "threshold",
      "fare", "silo", "deficit", "prominent", "dire", "coarse", "banter", "loom", "tenure", "genocide"
    ])
  },
  {
    id: 'd_v15', level: 'D', sessionNumber: 15, group: 'Harnessed the Wind', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 15', title: 'The Boy Who Harnessed the Wind (List 3)',
    subListsMatched: 'The Boy Who Harnessed the Wind: Chapters 6–7 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "scour", "accustomed", "taboo", "circumstances", "famine", "woeful", "ruse", "convene", "dowry", "sullen",
      "salvation", "intoxicating", "fracas", "taper", "deter", "tarpaulin", "console", "multitude", "intently", "nativity",
      "muster", "anemia", "brisk", "singe", "froth", "scald", "exception", "smolder", "septic", "lithe",
      "lye", "punctual", "sulk", "daze", "ravage", "resort", "converge", "ashen", "scoff", "malaria"
    ])
  },
  {
    id: 'd_v16', level: 'D', sessionNumber: 16, group: 'Harnessed the Wind', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 16', title: 'The Boy Who Harnessed the Wind (List 4)',
    subListsMatched: 'The Boy Who Harnessed the Wind: Chapters 8–10 (40)',
    homeworkNote: 'Mỗi đoạn đọc trong phiếu Reading, tìm 1–2 từ khó, ghi nghĩa theo ngữ cảnh và 2–3 từ đồng nghĩa sát nghĩa nhất.',
    words: dedupeWords([
      "turmoil", "encompass", "afterthought", "hobble", "jut", "suffice", "tourniquet", "forage", "prune", "delirium",
      "swaddle", "rampant", "essence", "parable", "disciple", "feeble", "battalion", "reclaim", "rigorous", "bog",
      "sliver", "induction", "patron", "hostile", "irrigation", "warp", "inspiration", "bounty", "pristine", "complexion",
      "cunning", "laden", "wallow", "pry", "harness", "overhaul", "earful", "insulate", "poach", "bashful"
    ])
  },
  {
    id: 'd_v17', level: 'D', sessionNumber: 17, group: 'Harnessed the Wind', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 17', title: 'The Boy Who Harnessed the Wind (List 5)',
    subListsMatched: 'The Boy Who Harnessed the Wind: Chapter 11–Epilogue (40)',
    homeworkNote: 'Lấy tối thiểu 20 từ vựng mới trong đề được giao và điền vào sheet từ vựng, đầy đủ các cột.',
    words: dedupeWords([
      "barren", "pallet", "waft", "equidistant", "cumbersome", "bask", "smug", "incandescent", "barge", "conduit",
      "filament", "polarity", "cog", "commodity", "static", "devise", "prototype", "deforestation", "vile", "vigil",
      "labored", "delegation", "dirge", "thicket", "concoct", "retaliation", "mangle", "scapegoat", "deprive", "stigma",
      "personnel", "activist", "gawk", "credible", "waiver", "prestigious", "budding", "spigot", "stimulation", "inaugural"
    ])
  },
  {
    id: 'd_v18', level: 'D', sessionNumber: 18, group: 'myPerspectives G12', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 18', title: 'myPerspectives: Grade 12 (List 1–3)',
    subListsMatched: 'myPerspectives G12: Unit 1 (20) + Unit 2 (22) + Unit 3 (38)',
    homeworkNote: 'Lấy tối thiểu 20 từ vựng mới trong đề được giao và điền vào sheet từ vựng, đầy đủ các cột.',
    words: dedupeWords([
      "lair", "stalk", "gorge", "gruesome", "writhing", "loathsome", "palette", "panel", "composition", "perspective",
      "lighting", "color", "embrace", "adore", "honor", "impertinent", "putrid", "vile", "embed", "navigation",
      "valiantly", "personable", "sincerity", "eminent", "discreet", "diligent", "delivery", "gesture", "reaction", "demagogue",
      "animosity", "provoke", "gifted", "taste", "fancy", "subjugation", "privileged", "fellowship", "row", "column",
      "heading", "statistic",
      "revolt", "captivity", "assault", "flout", "rebellious", "treason", "allegiance", "stealthy", "equivocate", "sacrilegious",
      "counterfeit", "breach", "foul", "rancor", "incense", "malice", "enrage", "malevolence", "pernicious", "laudable",
      "treacherous", "avaricious", "integrity", "sanctity", "perturbation", "agitation", "purge", "antidote", "pristine", "usurper",
      "edit", "pace", "toil", "assay", "devise", "perception", "unambiguous", "idiosyncratic"
    ])
  },
  {
    id: 'd_v19', level: 'D', sessionNumber: 19, group: 'myPerspectives G12', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 19', title: 'myPerspectives: Grade 12 (List 4–6)',
    subListsMatched: 'myPerspectives G12: Academic Vocab Units 1–3 (14) + Unit 4 Whole-Class (20) + Unit 4 Small-Group (15)',
    homeworkNote: 'Lấy tối thiểu 20 từ vựng mới trong đề được giao và điền vào sheet từ vựng, đầy đủ các cột.',
    words: dedupeWords([
      "purport", "credible", "assertion", "presume", "contradictory", "annotation", "theoretical", "prescribe", "conviction", "tenacious",
      "proficient", "justify", "diverse", "catalyst",
      "virtuous", "profanation", "profane", "laity", "dreadful", "delivery", "eternal", "proclamation", "faction", "imperial",
      "dominion", "edict", "ambassador", "cinematography", "superimpose", "mime", "typography", "realism", "stylization", "stylize",
      "sport", "languish", "succeed", "prime", "season", "jut", "converge", "entwine", "tedious", "chafe",
      "intolerable", "dim", "prismatic", "prism", "waver"
    ])
  },
  {
    id: 'd_v20', level: 'D', sessionNumber: 20, group: 'myPerspectives G12', category: 'level_d', sessionType: 'standard',
    badge: 'Vocabulary 20', title: 'myPerspectives: Grade 12 (List 7–10)',
    subListsMatched: 'myPerspectives G12: Unit 5 Whole-Class (18) + Unit 5 Small-Group (15) + Unit 6 (24) + Academic Vocab Units 4–6 (15)',
    homeworkNote: 'Lấy tối thiểu 20 từ vựng mới trong đề được giao và điền vào sheet từ vựng, đầy đủ các cột.',
    words: dedupeWords([
      "tranquil", "sublime", "serene", "harmony", "bliss", "desire", "hemlock", "requiem", "corpse", "decay",
      "dirge", "sepulcher", "hideous", "odious", "despair", "dread", "consternation", "malicious",
      "solemnity", "leaden", "dejected", "torrid", "sordid", "stagnant", "innocuous", "illusory", "impalpable", "amnesia",
      "cognitive", "pathological", "host", "correspondent", "interviewee",
      "assimilate", "entitlement", "upbringing", "myriad", "indigenous", "hybrid", "imperialism", "supplant", "despotic", "conventionalized",
      "conventional", "resolute", "pretext", "breadth", "abound", "innumerable", "entry", "cross-reference", "hyperlink", "desolation",
      "fervent", "blanch", "cavalry", "store",
      "engender", "transformation", "incorporate", "artifice", "inexorable", "inanimate", "infuse", "anachronism", "repercussion", "revelation",
      "migrate", "modify", "requisite", "reiterate", "implication"
    ])
  }
];

// --- SAFE STORAGE (AN TOÀN TRÊN TRÌNH DUYỆT ZALO / MESSENGER / SAFARI ẨN DANH) ---
const memoryStorage = {};
const safeStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memoryStorage[key] = String(value);
    }
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      delete memoryStorage[key];
    }
  }
};

// --- HELPER: FISHER-YATES SHUFFLE ---
const shuffleArray = (arr) => {
  const copy = Array.isArray(arr) ? [...arr] : [];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// --- HELPER: LÀM SẠCH DANH SÁCH TỪ BULK SEARCH (HỖ TRỢ COPY-PASTE TỪ VOCABULARY.COM / GOOGLE SHEET) ---
const parseBulkWords = (rawText) => {
  if (!rawText) return [];
  const skipRegex = /^(jump to activity|vocabulary list|full list|words only|definitions|practice|spelling bee|vocabulary jam|quiz|assign|share|copy link|learn words|sign up|log in|skip to content|http|www\.)/i;
  const lines = String(rawText)
    .replace(/\r/g, '\n')
    .split(/[\n,;•|]+/);

  const seen = new Set();
  const result = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || skipRegex.test(trimmed)) continue;

    const cleaned = trimmed
      .replace(/^\d+[\.\)\-\:\s]+/, '')
      .replace(/[\(\[].*?[\)\]]/g, '')
      .replace(/[^a-zA-Z\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned || cleaned.length < 2 || cleaned.length > 32) continue;
    const tokenCount = cleaned.split(' ').length;
    if (tokenCount > 3) continue;

    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(key);
    }
  }
  return result;
};

// --- HELPER: PARSE JSON AN TOÀN TỪ PHẢN HỒI GEMINI ---
const safeParseJSON = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return null;
  let cleaned = rawText
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      try {
        return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
      } catch {
        // fallback to object slice
      }
    }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
};

// --- HELPER: CHUẨN HÓA DỮ LIỆU TỪ VỰNG TRẢ VỀ TỪ AI ---
const normalizeWordData = (raw, fallbackWord) => {
  const item = raw && typeof raw === 'object' ? raw : {};

  const rawConn = String(item.connotation || item.tone || 'neutral').trim().toLowerCase();
  const connotation =
    rawConn.includes('pos') || rawConn.includes('tích')
      ? 'positive'
      : rawConn.includes('neg') || rawConn.includes('tiêu')
        ? 'negative'
        : 'neutral';

  const confusables = Array.isArray(item.confusables)
    ? item.confusables
        .filter((c) => c && c.word)
        .map((c) => ({
          word: String(c.word).trim(),
          meaning: String(c.meaning || '').trim(),
          trap: String(c.trap || '').trim()
        }))
    : [];

  const normalizedQuizzes = Array.isArray(item.quizzes)
    ? item.quizzes
        .filter((q) => q && q.question && Array.isArray(q.options) && q.options.length >= 2)
        .map((q, idx) => {
          const seenOpt = new Set();
          const uniqueOpts = [];
          q.options.forEach((opt) => {
            const cleanedOpt = String(opt || '').trim();
            if (cleanedOpt && !seenOpt.has(cleanedOpt.toLowerCase())) {
              seenOpt.add(cleanedOpt.toLowerCase());
              uniqueOpts.push(cleanedOpt);
            }
          });
          const rawAnswer = String(q.answer || uniqueOpts[0] || "").trim();
          const matchedOpt =
            uniqueOpts.find((o) => o.toLowerCase() === rawAnswer.toLowerCase()) || uniqueOpts[0] || rawAnswer;
          if (rawAnswer && !seenOpt.has(rawAnswer.toLowerCase())) {
            uniqueOpts.push(rawAnswer);
          }

          return {
            level: String(q.level || (idx === 0 ? "Dễ" : idx === 1 ? "Trung bình" : "Khó")),
            questionType: String(q.questionType || (idx === 0 ? "Nghĩa trong ngữ cảnh" : idx === 1 ? "Tình huống & Sắc thái" : "Bẫy dùng từ SAT")),
            hint: String(q.hint || "").trim(),
            question: String(q.question),
            options: shuffleArray(uniqueOpts),
            answer: matchedOpt,
            explanation: String(q.explanation || "Xem lại ngữ cảnh và sắc thái của từ trong câu.")
          };
        })
    : [];

  return {
    word: String(item.word || fallbackWord).trim().toLowerCase(),
    phonetic: String(item.phonetic || "/.../").trim(),
    type: String(item.type || item.pos || "n./adj.").trim(),
    meaning_en: String(item.meaning_en || "").trim(),
    connotation,
    connotationNote: String(item.connotationNote || "").trim(),
    vietnamese: String(item.vietnamese || item.meaning_vi || "Đang cập nhật nghĩa").trim(),
    origin: String(item.origin || "Đang cập nhật gốc từ...").trim(),
    blurb: String(item.blurb || "Từ vựng học thuật thường gặp trong bài thi Digital SAT.").trim(),
    confusables,
    synonyms: Array.isArray(item.synonyms) ? item.synonyms.filter(Boolean).map(String) : [],
    antonyms: Array.isArray(item.antonyms) ? item.antonyms.filter(Boolean).map(String) : [],
    examples: Array.isArray(item.examples)
      ? item.examples
          .filter((ex) => ex && ex.text)
          .map((ex) => ({
            type: String(ex.type || "Academic / SAT Context"),
            source: String(ex.source || "SAT Reading Practice"),
            text: String(ex.text)
          }))
      : [],
    quizzes: normalizedQuizzes,
    quizVersion: 4,
    suggestions: Array.isArray(item.suggestions)
      ? item.suggestions.filter(Boolean).map((s) => String(s).replace(/[\(\[].*?[\)\]]/g, "").trim())
      : [],
    isError: false
  };
};

// --- HELPER: CONNOTATION BADGE CONFIG ---
const getConnotationStyle = (connotation) => {
  if (connotation === 'positive') {
    return {
      label: 'Tích cực (+)',
      badgeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
      Icon: ThumbsUp
    };
  }
  if (connotation === 'negative') {
    return {
      label: 'Tiêu cực (-)',
      badgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/40',
      Icon: ThumbsDown
    };
  }
  return {
    label: 'Trung tính (0)',
    badgeClass: 'bg-slate-400/25 text-slate-200 border-slate-300/40',
    Icon: MinusCircle
  };
};

// --- ERROR BOUNDARY ---
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center font-sans">
          <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md border border-slate-200">
            <AlertTriangle className="w-14 h-14 text-amber-500 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-[#004488] mb-2">Ứng dụng gặp sự cố hiển thị</h2>
            <p className="text-sm text-slate-600 mb-5">
              Vui lòng nhấn nút bên dưới để khôi phục giao diện học tập. Dữ liệu từ vựng đã học của bạn vẫn an toàn.
            </p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="px-6 py-2.5 bg-[#004488] text-white font-bold rounded-xl hover:bg-blue-800 transition"
            >
              Khôi phục ngay
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- MAIN CORE COMPONENT ---
const SATVocabularyToolCore = ({ studentName = "" }) => {
  // Navigation & Search Modes
  const [activeTab, setActiveTab] = useState('study'); // 'study' | 'stats' | 'library'
  const [searchMode, setSearchMode] = useState('single'); // 'single' | 'bulk' | 'vocabcom'
  const [inputWord, setInputWord] = useState('');
  const [bulkInput, setBulkInput] = useState('');

  // Loading & Bulk Progress
  const [loading, setLoading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0, statusText: '' });
  const abortBulkRef = useRef(false);

  // Vocabulary.com Curriculum & Google Sheet Importer State
  const [selectedCourseLevel, setSelectedCourseLevel] = useState('CORE'); // 'CORE' | 'B' | 'C' | 'D' | 'SHEET'
  const [selectedVocabGroup, setSelectedVocabGroup] = useState('ALL');
  const [selectedDeckId, setSelectedDeckId] = useState('core_v01');
  const [selectedSubjectTag, setSelectedSubjectTag] = useState('ALL');
  const [customSessionInput, setCustomSessionInput] = useState('');
  const [curriculumModalFilter, setCurriculumModalFilter] = useState('ALL');
  const [vocabComUrl, setVocabComUrl] = useState('');
  const [importingUrl, setImportingUrl] = useState(false);

  // Google Sheets Live Sync State
  const [sheetUrl, setSheetUrl] = useState(DEFAULT_SHEET_URL);
  const [sheetTabName, setSheetTabName] = useState('Từ vựng đã thi');
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [sheetLinksFound, setSheetLinksFound] = useState([]);

  // Missed words tracker for smart Review Sessions (Vocab 19 Core & Vocab 20 Level B)
  const [missedWords, setMissedWords] = useState([]);
  const [showCurriculumModal, setShowCurriculumModal] = useState(false);

  // Feature 2: SRS Mastery ('hard' | 'learning' | 'mastered') & History Filter
  const [wordMastery, setWordMastery] = useState({});
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'hard' | 'learning' | 'mastered'
  const [flashcardOnlyHard, setFlashcardOnlyHard] = useState(false);

  // Feature 6: Speech Rate (0.75x / 1.0x) & Dictation / Spelling Practice
  const [speechRate, setSpeechRate] = useState(1.0);
  const [dictationOpen, setDictationOpen] = useState(false);
  const [dictationState, setDictationState] = useState({
    items: [],
    index: 0,
    input: '',
    status: null, // null | 'correct' | 'incorrect'
    showHint: false,
    revealedAnswer: false,
    score: 0,
    isFinished: false,
    title: ''
  });

  // Feature 1: AI Reading Passage (Digital SAT ~120 words + 3 questions)
  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [readingLoading, setReadingLoading] = useState(false);
  const [readingData, setReadingData] = useState(null);
  const [readingAnswers, setReadingAnswers] = useState({});
  const [readingXpClaimed, setReadingXpClaimed] = useState(false);

  // Feature 3: Student Study Report Card
  const [showReportModal, setShowReportModal] = useState(false);
  const [studentProfile, setStudentProfile] = useState({ name: studentName || '', courseClass: 'Level B' });
  const [dailyStats, setDailyStats] = useState({
    date: new Date().toDateString(),
    towersConquered: 0,
    miniTestBest: '',
    sentencesPassed: 0,
    readingPassagesDone: 0,
    dictationCorrect: 0
  });
  // Chế độ Hạn mức Tài khoản Riêng (Cách 2: Dùng thử Gemini Canvas + tùy chọn nâng cao)
  const [quotaAccountLabel, setQuotaAccountLabel] = useState('');
  const [tempQuotaLabel, setTempQuotaLabel] = useState('');
  const [quotaLimitHit, setQuotaLimitHit] = useState(false);
  const [showCanvasGuide, setShowCanvasGuide] = useState(false);
  const [showAdvancedApiKey, setShowAdvancedApiKey] = useState(false);

  // Feature 4: Teacher Assignment Link & Short Code (Tương thích 100% với Gemini Share Link)
  const [publicShareUrl, setPublicShareUrl] = useState(DEFAULT_SHARE_URL);
  const [assignLinkModalOpen, setAssignLinkModalOpen] = useState(false);
  const [assignLinkUrl, setAssignLinkUrl] = useState('');
  const [assignShortCode, setAssignShortCode] = useState('');
  const [assignZaloMessage, setAssignZaloMessage] = useState('');
  const [assignLinkLabel, setAssignLinkLabel] = useState('');
  const [importAssignInput, setImportAssignInput] = useState('');
  const [quickCodeInput, setQuickCodeInput] = useState('');

  // In-app browser warning (Zalo / Messenger / Facebook)
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [dismissInAppBanner, setDismissInAppBanner] = useState(false);

  // Feature 5: Export Hub (Quizlet / Anki / PDF Worksheet + In-App Preview)
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportSourceItems, setExportSourceItems] = useState(null);
  const [exportTitle, setExportTitle] = useState('Kho từ đã học');
  const [worksheetMode, setWorksheetMode] = useState('student'); // 'student' | 'teacher'
  const [worksheetPreviewOpen, setWorksheetPreviewOpen] = useState(false);

  // Results (Single or Bulk)
  const [resultsList, setResultsList] = useState([]);
  const [activeResultIndex, setActiveResultIndex] = useState(0);
  const [retryingWord, setRetryingWord] = useState(null);

  // History (also acts as Cache)
  const [history, setHistory] = useState([]);

  // Quiz state per word
  const [quizOpenMap, setQuizOpenMap] = useState({});
  const [quizIndexMap, setQuizIndexMap] = useState({});
  const [quizStatusMap, setQuizStatusMap] = useState({});
  const [quizSelectedMap, setQuizSelectedMap] = useState({});
  const [quizWrongOptionsMap, setQuizWrongOptionsMap] = useState({});
  const [quizHintOpenMap, setQuizHintOpenMap] = useState({});
  const [towerBonusClaimedMap, setTowerBonusClaimedMap] = useState({});
  const [regeneratingQuizWord, setRegeneratingQuizWord] = useState(null);

  // Feature 1.3: Active Recall Sentence Practice per word
  const [sentenceInputs, setSentenceInputs] = useState({});
  const [sentenceFeedbacks, setSentenceFeedbacks] = useState({});
  const [checkingSentenceWord, setCheckingSentenceWord] = useState(null);

  // Feature 1.2: Mini-Test Modal State
  const [miniTestOpen, setMiniTestOpen] = useState(false);
  const [miniTestState, setMiniTestState] = useState({
    questions: [],
    currentIndex: 0,
    answers: {},
    isFinished: false,
    xpClaimed: false
  });

  // Gamification & User Stats
  const [streak, setStreak] = useState(1);
  const [wordsToday, setWordsToday] = useState(0);
  const [dailyWord, setDailyWord] = useState(DAILY_WORDS[0]);
  const [dailyQuote, setDailyQuote] = useState(QUOTES[0]);
  const [weeklyActivity, setWeeklyActivity] = useState([false, false, false, false, false, false, false]);
  const [xp, setXP] = useState(0);
  const [level, setLevel] = useState(1);

  // Notifications & Modals
  const [notification, setNotification] = useState(null);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [showDailyBonus, setShowDailyBonus] = useState(false);
  const [showBadgeDetails, setShowBadgeDetails] = useState(null);

  // Flashcards
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [flashcardReviewedWords, setFlashcardReviewedWords] = useState([]);
  const flashcardTouchStartXRef = useRef(null);

  // Speed Review
  const [speedReviewMode, setSpeedReviewMode] = useState(false);
  const [speedReviewData, setSpeedReviewData] = useState({
    questions: [],
    currentIndex: 0,
    score: 0,
    timeLeft: 30,
    isActive: false,
    isFinished: false
  });

  // Smart Review & API Key Settings
  const [reviewSuggestion, setReviewSuggestion] = useState(null);
  const [customApiKey, setCustomApiKey] = useState('');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');

  // Refs
  const resultRef = useRef(null);
  const topRef = useRef(null);
  const backupFileInputRef = useRef(null);
  const hasHydratedStatsRef = useRef(false);
  const levelRef = useRef(1);
  const historyRef = useRef([]);
  const wordsTodayRef = useRef(0);

  // --- INITIALIZATION ---
  useEffect(() => {
    try {
      const savedKey = safeStorage.getItem('sat_custom_gemini_key') || '';
      setCustomApiKey(savedKey);
      setTempApiKey(savedKey);

      const savedQuotaLabel = safeStorage.getItem('sat_custom_quota_label') || '';
      setQuotaAccountLabel(savedQuotaLabel);
      setTempQuotaLabel(savedQuotaLabel);

      const savedShareUrl = safeStorage.getItem('sat_public_share_url_v1');
      if (savedShareUrl) setPublicShareUrl(savedShareUrl);

      // Phát hiện trình duyệt nhúng Zalo / Facebook / Messenger để nhắc học sinh mở Chrome/Safari
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
      if (/Zalo|FBAN|FBAV|Messenger|Instagram|Line/i.test(ua)) {
        setIsInAppBrowser(true);
      }

      fetch('/api/vocabulary/history')
        .then((r) => (r.ok ? r.json() : null))
        .then((dbItems) => {
          if (!Array.isArray(dbItems) || !dbItems.length) return;
          const map = new Map(historyRef.current.map((h) => [String(h.word || '').toLowerCase(), h]));
          dbItems.forEach((it) => {
            if (it && it.word && !it.isError) {
              const k = String(it.word).toLowerCase();
              if (!map.has(k)) map.set(k, it);
            }
          });
          const merged = Array.from(map.values()).slice(0, 120);
          historyRef.current = merged;
          setHistory(merged);
          safeStorage.setItem('sat_vocab_history_v2', JSON.stringify(merged));
        })
        .catch(() => {});
      const savedHistoryRaw = safeStorage.getItem('sat_vocab_history_v2');
      if (savedHistoryRaw) {
        const parsed = JSON.parse(savedHistoryRaw);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((item) => item && item.word && !item.isError);
          historyRef.current = valid;
          setHistory(valid);
          if (valid.length > 0) {
            setReviewSuggestion(valid[Math.floor(Math.random() * valid.length)]);
          }
        }
      }

      const savedMissedRaw = safeStorage.getItem('sat_missed_words_v1');
      if (savedMissedRaw) {
        const parsedMissed = JSON.parse(savedMissedRaw);
        if (Array.isArray(parsedMissed)) setMissedWords(parsedMissed);
      }

      const savedMasteryRaw = safeStorage.getItem('sat_word_mastery_v1');
      if (savedMasteryRaw) {
        const parsedMastery = JSON.parse(savedMasteryRaw);
        if (parsedMastery && typeof parsedMastery === 'object') setWordMastery(parsedMastery);
      }

      const savedRate = parseFloat(safeStorage.getItem('sat_speech_rate_v1') || '1');
      if (savedRate === 0.75 || savedRate === 1) setSpeechRate(savedRate);

      const savedProfileRaw = safeStorage.getItem('sat_student_profile_v1');
      if (savedProfileRaw) {
        const parsedProfile = JSON.parse(savedProfileRaw);
        if (parsedProfile && typeof parsedProfile === 'object') {
          setStudentProfile({
            name: String(parsedProfile.name || ''),
            courseClass: String(parsedProfile.courseClass || 'Level B')
          });
        }
      }

      const todayKey = new Date().toDateString();
      const savedDailyStatsRaw = safeStorage.getItem('sat_daily_stats_v1');
      if (savedDailyStatsRaw) {
        const parsedStats = JSON.parse(savedDailyStatsRaw);
        if (parsedStats && parsedStats.date === todayKey) {
          setDailyStats(parsedStats);
        } else {
          const fresh = {
            date: todayKey,
            towersConquered: 0,
            miniTestBest: '',
            sentencesPassed: 0,
            readingPassagesDone: 0,
            dictationCorrect: 0
          };
          setDailyStats(fresh);
          safeStorage.setItem('sat_daily_stats_v1', JSON.stringify(fresh));
        }
      } else {
        setDailyStats((prev) => ({ ...prev, date: todayKey }));
      }

      const savedXP = parseInt(safeStorage.getItem('user_xp') || '0', 10) || 0;
      const savedLevel = Math.floor(Math.sqrt(savedXP / 50)) + 1;
      levelRef.current = savedLevel;
      setXP(savedXP);
      setLevel(savedLevel);
      hasHydratedStatsRef.current = true;

      const savedWeeklyRaw = safeStorage.getItem('weekly_activity');
      let loadedWeekly = [false, false, false, false, false, false, false];
      if (savedWeeklyRaw) {
        const w = JSON.parse(savedWeeklyRaw);
        if (Array.isArray(w) && w.length === 7) loadedWeekly = w;
      }

      const lastVisit = safeStorage.getItem('last_visit_date');
      const currentStreak = parseInt(safeStorage.getItem('study_streak') || '0', 10) || 0;
      const savedWordsToday = parseInt(safeStorage.getItem('words_learned_today') || '0', 10) || 0;
      const today = new Date().toDateString();
      const todayDayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

      if (lastVisit !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        const nextStreak = lastVisit === yesterday.toDateString() ? currentStreak + 1 : 1;
        setStreak(nextStreak);
        safeStorage.setItem('study_streak', String(nextStreak));
        wordsTodayRef.current = 0;
        setWordsToday(0);
        safeStorage.setItem('words_learned_today', '0');
        safeStorage.setItem('last_visit_date', today);
        setShowDailyBonus(true);

        const updatedWeek = [...loadedWeekly];
        if (todayDayIndex >= 0 && todayDayIndex < 7) updatedWeek[todayDayIndex] = true;
        setWeeklyActivity(updatedWeek);
        safeStorage.setItem('weekly_activity', JSON.stringify(updatedWeek));
      } else {
        setStreak(Math.max(1, currentStreak));
        wordsTodayRef.current = savedWordsToday;
        setWordsToday(savedWordsToday);
        setWeeklyActivity(loadedWeekly);
      }

      const dayIndex = new Date().getDate() % DAILY_WORDS.length;
      setDailyWord(DAILY_WORDS[dayIndex]);
      setDailyQuote(QUOTES[dayIndex % QUOTES.length]);

      // Tự động nhận diện Link giao bài của Giáo viên (?deck=... hoặc ?words=... hoặc trong hash)
      const searchParams = new URLSearchParams(window.location.search || '');
      const hashStr = (window.location.hash || '').replace(/^#/, '');
      const hashParams = new URLSearchParams(hashStr.includes('=') ? hashStr : '');
      const assignedDeckId = searchParams.get('deck') || hashParams.get('deck');
      const assignedWordsParam = searchParams.get('words') || hashParams.get('words');
      const assignedTitle = searchParams.get('title') || hashParams.get('title');

      if (assignedDeckId) {
        const foundDeck = VOCAB_COM_CURRICULUM.find((d) => d.id === assignedDeckId);
        if (foundDeck) {
          setSearchMode('vocabcom');
          setSelectedCourseLevel(foundDeck.level);
          setSelectedVocabGroup('ALL');
          setSelectedDeckId(foundDeck.id);
          setActiveTab('study');
          setNotification({
            message: `Đã mở đúng bài thầy giao: ${COURSE_LEVEL_META[foundDeck.level]?.name || foundDeck.level} — ${foundDeck.badge}: ${foundDeck.title}!`,
            type: 'success'
          });
        }
      } else if (assignedWordsParam) {
        const decodedWords = parseBulkWords(assignedWordsParam.replace(/,/g, '\n'));
        if (decodedWords.length > 0) {
          setBulkInput(decodedWords.join('\n'));
          setSearchMode('bulk');
          setActiveTab('study');
          setNotification({
            message: `Đã nạp sẵn ${decodedWords.length} từ thầy giao${assignedTitle ? ` (${assignedTitle})` : ''}! Nhấn "Phân tích ngay" để bắt đầu.`,
            type: 'success'
          });
        }
      }
    } catch {
      // Safe fallback
    }
  }, []);

  // --- TIMER CHO SPEED REVIEW ---
  useEffect(() => {
    let timer;
    if (speedReviewMode && speedReviewData.isActive && speedReviewData.timeLeft > 0) {
      timer = setInterval(() => {
        setSpeedReviewData((prev) => {
          if (prev.timeLeft <= 1) {
            return { ...prev, timeLeft: 0, isActive: false, isFinished: true };
          }
          return { ...prev, timeLeft: prev.timeLeft - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [speedReviewMode, speedReviewData.isActive, speedReviewData.timeLeft]);

  // --- ĐỒNG BỘ LEVEL & THÔNG BÁO THĂNG CẤP (AN TOÀN DƯỚI REACT STRICTMODE) ---
  useEffect(() => {
    const nextLvl = Math.floor(Math.sqrt(xp / 50)) + 1;
    if (hasHydratedStatsRef.current && nextLvl > levelRef.current) {
      levelRef.current = nextLvl;
      setLevel(nextLvl);
      setShowLevelUp(true);
    } else if (nextLvl !== levelRef.current) {
      levelRef.current = nextLvl;
      setLevel(nextLvl);
    }
  }, [xp]);

  // --- NOTIFICATION HELPER ---
  const showNotification = (msg, type = 'success') => {
    setNotification({ message: msg, type });
    setTimeout(() => {
      setNotification((prev) => (prev && prev.message === msg ? null : prev));
    }, 3500);
  };

  const playAudio = (text, rateOverride = null) => {
    try {
      if (!window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = rateOverride || speechRate || 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore if speech synthesis unsupported
    }
  };

  const toggleSpeechRate = () => {
    const next = speechRate === 1.0 ? 0.75 : 1.0;
    setSpeechRate(next);
    safeStorage.setItem('sat_speech_rate_v1', String(next));
    showNotification(`Đã chỉnh tốc độ đọc: ${next}x (${next === 0.75 ? 'Chậm rõ' : 'Chuẩn tự nhiên'})`, 'info');
  };

  // --- HELPER: CẬP NHẬT THỐNG KÊ PHIẾU BÁO CÁO NGÀY ---
  const updateDailyStat = (updater) => {
    const todayKey = new Date().toDateString();
    setDailyStats((prev) => {
      const base =
        prev.date === todayKey
          ? prev
          : {
              date: todayKey,
              towersConquered: 0,
              miniTestBest: '',
              sentencesPassed: 0,
              readingPassagesDone: 0,
              dictationCorrect: 0
            };
      const updated = { ...base, ...updater(base), date: todayKey };
      safeStorage.setItem('sat_daily_stats_v1', JSON.stringify(updated));
      return updated;
    });
  };

  // --- FEATURE 2: ĐÁNH DẤU MỨC ĐỘ THUỘC (SRS) ---
  const setWordSrsStatus = (word, status) => {
    const key = String(word || '').trim().toLowerCase();
    if (!key) return;
    setWordMastery((prev) => {
      const next = { ...prev };
      if (next[key] === status) {
        delete next[key];
      } else {
        next[key] = status;
      }
      safeStorage.setItem('sat_word_mastery_v1', JSON.stringify(next));
      return next;
    });
  };

  // --- FEATURE 1: SINH ĐOẠN ĐỌC DIGITAL SAT THỰC CHIẾN (~120 TỪ + 3 CÂU HỎI) ---
  const handleGenerateReadingPassage = async (sourceWords = null, label = 'Nhóm từ vừa học') => {
    const validCurrentResults = resultsList.filter((r) => r && !r.isError);
    const rawPool = Array.isArray(sourceWords)
      ? sourceWords
      : validCurrentResults.length >= 3
        ? validCurrentResults.map((r) => r.word)
        : history.filter((h) => h && !h.isError).map((h) => h.word);

    const uniquePool = dedupeWords(rawPool);
    if (uniquePool.length < 4) {
      showNotification("Cần ít nhất 4 từ vựng (từ buổi học, Bulk Search hoặc Kho từ) để tạo đoạn đọc Digital SAT!", "info");
      return;
    }

    const picked = shuffleArray(uniquePool).slice(0, Math.min(6, uniquePool.length));
    setReadingModalOpen(true);
    setReadingLoading(true);
    setReadingData(null);
    setReadingAnswers({});
    setReadingXpClaimed(false);

    const prompt = `
Bạn là chuyên gia biên soạn đề thi Digital SAT của trung tâm SAT Thủ Khoa Đức An.
Hãy chọn và ghép khéo léo 5–6 từ sau đây vào MỘT đoạn đọc học thuật chuẩn Digital SAT dài khoảng 110–135 từ tiếng Anh (chủ đề khoa học, lịch sử, xã hội hoặc nghệ thuật tự nhiên, mạch lạc): ${JSON.stringify(picked)}.

Trong đoạn văn, đánh dấu mỗi từ mục tiêu được dùng bằng cặp dấu **từ** (ví dụ: **cavalier**).
Sau đó tạo ĐÚNG 3 câu hỏi đọc hiểu chuẩn Digital SAT gồm:
- Câu 1: Words in Context (hỏi nghĩa của 1 trong các từ mục tiêu trong đoạn)
- Câu 2: Author's Tone / Attitude (hỏi giọng điệu hoặc thái độ tác giả trong đoạn)
- Câu 3: Central Claim / Main Purpose (hỏi luận điểm chính hoặc mục đích chính của đoạn)

Trả về ĐÚNG 1 đối tượng JSON thuần (không markdown, không giải thích ngoài JSON):
{
  "topic": "Chủ đề ngắn gọn (vd: Environmental Science / Art History)",
  "title": "Tiêu đề ngắn gọn cho đoạn đọc",
  "targetWordsUsed": ["word1", "word2", "word3", "word4", "word5"],
  "passage": "Đoạn văn tiếng Anh ~120 từ có đánh dấu **từ mục tiêu**...",
  "questions": [
    {
      "skill": "Words in Context",
      "question": "As used in the text, what does the word '...' most nearly mean?",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "answer": "Khớp chính xác 100% với 1 trong 4 options",
      "explanation": "Giải thích chi tiết bằng tiếng Việt dựa vào dẫn chứng trong đoạn văn."
    },
    {
      "skill": "Tone & Attitude",
      "question": "Which choice best describes the author's tone toward the subject discussed in the text?",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "answer": "Khớp chính xác 100% với 1 trong 4 options",
      "explanation": "Giải thích chi tiết bằng tiếng Việt."
    },
    {
      "skill": "Central Claim / Purpose",
      "question": "Which choice best states the main claim or primary purpose of the text?",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "answer": "Khớp chính xác 100% với 1 trong 4 options",
      "explanation": "Giải thích chi tiết bằng tiếng Việt."
    }
  ]
}
`;

    const res = await callGeminiWithRetry(prompt, { maxRetries: 1 });
    if (res.ok && res.data && res.data.passage && Array.isArray(res.data.questions)) {
      const normalizedQuestions = res.data.questions.slice(0, 3).map((q) => {
        const opts = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [];
        const ans = String(q.answer || opts[0] || '').trim();
        return {
          skill: String(q.skill || 'SAT Reading'),
          question: String(q.question || ''),
          options: shuffleArray(opts),
          answer: opts.find((o) => o.toLowerCase() === ans.toLowerCase()) || ans,
          explanation: String(q.explanation || '')
        };
      });
      setReadingData({
        label,
        topic: String(res.data.topic || 'Digital SAT Passage'),
        title: String(res.data.title || 'Đoạn Đọc Thực Chiến SAT'),
        targetWordsUsed: Array.isArray(res.data.targetWordsUsed) ? res.data.targetWordsUsed : picked,
        passage: String(res.data.passage),
        questions: normalizedQuestions
      });
    } else {
      showNotification("AI đang bận tạo đoạn đọc, bạn hãy bấm thử lại sau vài giây nhé!", "info");
      setReadingModalOpen(false);
    }
    setReadingLoading(false);
  };

  // --- FEATURE 6: LUYỆN NGHE – GÕ CHÍNH TẢ (SPELLING / DICTATION) ---
  const startDictationPractice = (sourceItems = null, title = 'Luyện Nghe & Gõ Chính Tả') => {
    const validCurrentResults = resultsList.filter((r) => r && !r.isError);
    const rawPool = Array.isArray(sourceItems)
      ? sourceItems
      : validCurrentResults.length >= 2
        ? validCurrentResults
        : history;
    const valid = (rawPool || []).filter((item) => item && !item.isError && item.word && item.vietnamese);
    if (valid.length === 0) {
      showNotification("Cần ít nhất 1 từ vựng đã phân tích để bắt đầu Luyện Nghe – Gõ Chính Tả!", "info");
      return;
    }
    const items = shuffleArray(valid).slice(0, Math.min(10, valid.length));
    setDictationState({
      items,
      index: 0,
      input: '',
      status: null,
      showHint: false,
      revealedAnswer: false,
      score: 0,
      isFinished: false,
      title
    });
    setDictationOpen(true);
    setTimeout(() => playAudio(items[0].word), 250);
  };

  const handleCheckDictation = (e) => {
    if (e) e.preventDefault();
    const currentItem = dictationState.items[dictationState.index];
    if (!currentItem || dictationState.status === 'correct') return;

    const typed = dictationState.input.trim().toLowerCase();
    const target = currentItem.word.trim().toLowerCase();
    if (!typed) return;

    if (typed === target) {
      const earnedPoint = !dictationState.revealedAnswer;
      setDictationState((prev) => ({
        ...prev,
        status: 'correct',
        score: earnedPoint ? prev.score + 1 : prev.score
      }));
      if (earnedPoint) {
        addXP(XP_REWARDS.DICTATION_CORRECT);
        updateDailyStat((s) => ({ dictationCorrect: s.dictationCorrect + 1 }));
      } else {
        showNotification("Đã ghi nhận luyện gõ lại chính tả (không cộng XP do đã xem đáp án).", "info");
      }
    } else {
      setDictationState((prev) => ({ ...prev, status: 'incorrect' }));
      recordMissedWord(currentItem.word);
    }
  };

  // --- FEATURE 4: TẠO LINK & MÃ GIAO BÀI NHANH CHO GIÁO VIÊN (CHUẨN CHO GEMINI SHARE LINK & ZALO) ---
  const buildAssignmentArtifacts = (shareBase, { deckId = null, words = null, title = '', homeworkNote = '' }) => {
    const cleanShareBase = (shareBase || DEFAULT_SHARE_URL).trim().replace(/[?#].*$/, '') || DEFAULT_SHARE_URL;
    const params = new URLSearchParams();
    let shortCode = '';
    if (deckId) {
      const foundDeck = VOCAB_COM_CURRICULUM.find((d) => d.id === deckId);
      shortCode = foundDeck ? getDeckShortCode(foundDeck) : deckId.toUpperCase();
      params.set('deck', deckId);
    } else if (Array.isArray(words) && words.length > 0) {
      const cleanWords = dedupeWords(words).slice(0, 50);
      shortCode = `WORDS:${cleanWords.join(',')}`;
      params.set('words', cleanWords.join(','));
      if (title) params.set('title', title);
    }
    const generated = `${cleanShareBase}?${params.toString()}`;
    const isSessionCode = shortCode && !shortCode.startsWith('WORDS:');
    const zaloMsg = [
      `📚 BÀI TẬP TỪ VỰNG DIGITAL SAT — SAT THỦ KHOA ĐỨC AN`,
      `📌 Nội dung: ${title || shortCode}`,
      homeworkNote ? `📝 Ghi chú BTVN: ${homeworkNote}` : '',
      `🔗 Link vào học: ${cleanShareBase}`,
      isSessionCode
        ? `🔑 Mã mở nhanh buổi học: ${shortCode} (Vào link → nhập mã "${shortCode}" ở ô "Nhập mã buổi thầy giao")`
        : `🔑 Dán mã danh sách từ này vào ô "Nhập mã buổi thầy giao":\n${shortCode}`,
      `✨ Hạn mức AI riêng (không bị nghẽn khi cả lớp học): Đăng nhập Gemini cá nhân → bấm "Gemini riêng" góc trên phải (hoặc "Dùng thử Gemini Canvas" góc dưới phải) → chọn Preview.`,
      `💡 Lưu ý điện thoại: Bấm dấu ⋯ trên Zalo → "Mở bằng Safari/Chrome" để nghe phát âm & tải file mượt nhất.`,
      `✅ Học xong nhớ bấm nút "Báo cáo" góc trên phải để chụp/copy phiếu nộp vào nhóm lớp nhé!`
    ]
      .filter(Boolean)
      .join('\n');

    return { generated, shortCode, zaloMsg };
  };

  const handleOpenAssignmentLink = ({ deckId = null, words = null, title = '', homeworkNote = '' }) => {
    try {
      const { generated, shortCode, zaloMsg } = buildAssignmentArtifacts(publicShareUrl, {
        deckId,
        words,
        title,
        homeworkNote
      });
      setAssignLinkUrl(generated);
      setAssignShortCode(shortCode);
      setAssignZaloMessage(zaloMsg);
      setAssignLinkLabel(title || (deckId ? `Buổi học ${deckId}` : 'Danh sách giao bài tùy chỉnh'));
      setAssignLinkModalOpen(true);
    } catch {
      showNotification("Không thể tạo link giao bài trên trình duyệt này.", "info");
    }
  };

  const handleApplyAssignmentLink = (rawInput) => {
    const text = String(rawInput || '').trim();
    if (!text) return;
    try {
      // 1. Hỗ trợ mã mở nhanh cực ngắn (vd: CORE-01, B-03, C-05, D-12)
      const matchedShortDeck = findDeckByQuickCode(text, VOCAB_COM_CURRICULUM);
      if (matchedShortDeck) {
        setSelectedCourseLevel(matchedShortDeck.level);
        setSelectedVocabGroup('ALL');
        setSelectedSubjectTag('ALL');
        setSelectedDeckId(matchedShortDeck.id);
        setSearchMode('vocabcom');
        setActiveTab('study');
        setShowSettingsModal(false);
        setAssignLinkModalOpen(false);
        setQuickCodeInput('');
        showNotification(
          `Đã mở đúng buổi thầy giao (${getDeckShortCode(matchedShortDeck)}): ${COURSE_LEVEL_META[matchedShortDeck.level]?.name} — ${matchedShortDeck.badge}: ${matchedShortDeck.title}!`,
          'success'
        );
        return;
      }

      // 2. Hỗ trợ mã danh sách từ tùy chỉnh (WORDS:smug,cavalier,...)
      if (/^WORDS:/i.test(text)) {
        const words = parseBulkWords(text.replace(/^WORDS:/i, '').replace(/,/g, '\n'));
        if (words.length > 0) {
          setBulkInput(words.join('\n'));
          setSearchMode('bulk');
          setActiveTab('study');
          setShowSettingsModal(false);
          setAssignLinkModalOpen(false);
          setQuickCodeInput('');
          showNotification(`Đã nạp sẵn ${words.length} từ thầy giao vào Bulk Search! Bấm "Phân tích ngay" để bắt đầu.`, 'success');
          return;
        }
      }

      // 3. Hỗ trợ dán nguyên URL có ?deck=... hoặc ?words=...
      const queryPart = text.includes('?')
        ? text.split('?')[1].split('#')[0]
        : text.includes('#')
          ? text.split('#')[1]
          : text;
      const params = new URLSearchParams(queryPart);
      const deckId = params.get('deck');
      const wordsParam = params.get('words');
      const titleParam = params.get('title');

      if (deckId) {
        const foundDeck = VOCAB_COM_CURRICULUM.find((d) => d.id === deckId);
        if (foundDeck) {
          setSelectedCourseLevel(foundDeck.level);
          setSelectedVocabGroup('ALL');
          setSelectedSubjectTag('ALL');
          setSelectedDeckId(foundDeck.id);
          setSearchMode('vocabcom');
          setActiveTab('study');
          setShowSettingsModal(false);
          setAssignLinkModalOpen(false);
          setQuickCodeInput('');
          showNotification(`Đã mở đúng buổi thầy giao: ${COURSE_LEVEL_META[foundDeck.level]?.name} — ${foundDeck.badge}!`, 'success');
          return;
        }
      }
      if (wordsParam) {
        const words = parseBulkWords(wordsParam.replace(/,/g, '\n'));
        if (words.length > 0) {
          setBulkInput(words.join('\n'));
          setSearchMode('bulk');
          setActiveTab('study');
          setShowSettingsModal(false);
          setAssignLinkModalOpen(false);
          setQuickCodeInput('');
          showNotification(`Đã nạp ${words.length} từ từ Link giao bài${titleParam ? ` (${titleParam})` : ''}!`, 'success');
          return;
        }
      }
      showNotification("Mã chưa khớp! Hãy thử nhập mã dạng CORE-01, B-03, C-05, D-12 hoặc dán đúng mã thầy gửi.", "info");
    } catch {
      showNotification("Không đọc được mã/link giao bài này.", "info");
    }
  };

  // --- FEATURE 5: XUẤT QUIZLET / ANKI & PHIẾU IN PDF (WORKSHEET) ---
  const openExportHub = (items = null, title = 'Kho từ đã học') => {
    const valid = (Array.isArray(items) ? items : history).filter((it) => it && it.word && !it.isError);
    if (valid.length === 0) {
      showNotification("Chưa có từ vựng nào để xuất hoặc in phiếu!", "info");
      return;
    }
    setExportSourceItems(valid);
    setExportTitle(title);
    setExportModalOpen(true);
  };

  const copyTextToClipboard = async (text, successMsg) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showNotification(successMsg, 'success');
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showNotification(successMsg, 'success');
      return true;
    } catch {
      showNotification("Trình duyệt chặn copy tự động, bạn hãy bôi đen và nhấn Ctrl+C nhé!", "info");
      return false;
    }
  };

  const buildQuizletAnkiText = (items) => {
    return items
      .map((item) => {
        const tone =
          item.connotation === 'positive' ? '(+)' : item.connotation === 'negative' ? '(-)' : '(0)';
        const syns = item.synonyms?.length ? ` | Syn: ${item.synonyms.join(', ')}` : '';
        const ex = item.examples?.[0]?.text ? ` | VD: ${item.examples[0].text}` : '';
        const def = `[${item.type}] ${tone} ${item.vietnamese}${item.meaning_en ? ` — ${item.meaning_en}` : ''}${syns}${ex}`
          .replace(/[\r\n\t]+/g, ' ')
          .trim();
        return `${item.word}\t${def}`;
      })
      .join('\n');
  };

  const handleDownloadAnkiTxt = (items, title) => {
    const content = buildQuizletAnkiText(items);
    const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Anki_Quizlet_${sanitizeFilename(title, 'SAT_Cards')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotification(`Đã tải file .txt chuẩn nhập thẳng vào Anki / Quizlet (${items.length} thẻ)!`, 'success');
  };

  const handleOpenPrintWorksheet = (items, mode, title) => {
    const html = buildWorksheetHtml(items, mode, title);
    try {
      const win = window.open('', '_blank', 'width=960,height=780');
      if (win && win.document) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        setTimeout(() => {
          try { win.focus(); win.print(); } catch { /* ignore */ }
        }, 350);
        return;
      }
    } catch {
      // Fallback download below
    }
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Phieu_In_SAT_${mode === 'teacher' ? 'GiaoVien' : 'HocSinh'}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotification("Đã tải file phiếu in (.html) — mở file bằng trình duyệt rồi bấm Ctrl+P để in hoặc lưu PDF!", "success");
  };

  // --- FEATURE 3: COPY PHIẾU BÁO CÁO NỘP BÀI ZALO ---
  const handleCopyStudentReport = () => {
    const name = studentProfile.name.trim() || '(Chưa nhập họ tên)';
    const cls = studentProfile.courseClass || 'Level B';
    const hardCnt = Object.values(wordMastery).filter((v) => v === 'hard').length;
    const masteredCnt = Object.values(wordMastery).filter((v) => v === 'mastered').length;
    const todayStr = new Date().toLocaleDateString('vi-VN');

    const lines = [
      `📋 BÁO CÁO HỌC TỪ VỰNG DIGITAL SAT — ${todayStr}`,
      `🏫 SAT Thủ Khoa Đức An (20 điểm 1600 SAT)`,
      `👤 Học sinh: ${name} | Lớp: ${cls}`,
      `🔥 Streak: ${streak} ngày | ⭐ Cấp ${level} (${xp.toLocaleString()} XP)`,
      `📚 Từ đã học hôm nay: ${wordsToday}/${DAILY_GOAL} từ (Tổng kho: ${history.length} từ)`,
      `🏔️ Đỉnh Tháp Kiến Thức chinh phục hôm nay: ${dailyStats.towersConquered}`,
      `📝 Mini-Test tốt nhất hôm nay: ${dailyStats.miniTestBest || 'Chưa làm'}`,
      `✍️ Câu đặt đạt chuẩn SAT (≥7/10): ${dailyStats.sentencesPassed} câu`,
      `📖 Đoạn đọc AI Reading hoàn thành: ${dailyStats.readingPassagesDone}`,
      `🎧 Luyện Nghe & Gõ chính tả đúng: ${dailyStats.dictationCorrect} từ`,
      `📌 Trạng thái SRS: ${masteredCnt} Đã thuộc • ${hardCnt} Hay quên`
    ].join('\n');

    copyTextToClipboard(lines, "Đã copy phiếu báo cáo học tập — dán thẳng vào nhóm Zalo lớp nộp bài nhé!");
  };

  // --- FEATURE 7: SAO LƯU & KHÔI PHỤC TIẾN ĐỘ (JSON) ---
  const handleExportBackupJson = () => {
    try {
      const payload = {
        app: 'SAT_Thu_Khoa_Duc_An',
        version: 4,
        exportedAt: new Date().toISOString(),
        data: {
          xp,
          level,
          streak,
          wordsToday,
          weeklyActivity,
          history,
          missedWords,
          wordMastery,
          studentProfile,
          dailyStats,
          speechRate
        }
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SAT_Thu_Khoa_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotification("Đã tải file sao lưu tiến độ (.json) về máy!", "success");
    } catch {
      showNotification("Không thể tạo file sao lưu lúc này.", "info");
    }
  };

  const handleImportBackupJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const d = parsed?.data || parsed;
        if (!d || typeof d !== 'object' || (!Array.isArray(d.history) && typeof d.xp !== 'number')) {
          showNotification("File JSON không đúng định dạng sao lưu của SAT Thủ Khoa!", "info");
          return;
        }
        if (typeof d.xp === 'number') {
          const restoredLevel = Math.floor(Math.sqrt(d.xp / 50)) + 1;
          levelRef.current = restoredLevel;
          setXP(d.xp);
          safeStorage.setItem('user_xp', String(d.xp));
          setLevel(restoredLevel);
        }
        if (typeof d.streak === 'number') {
          setStreak(d.streak);
          safeStorage.setItem('study_streak', String(d.streak));
        }
        if (typeof d.wordsToday === 'number') {
          wordsTodayRef.current = d.wordsToday;
          setWordsToday(d.wordsToday);
          safeStorage.setItem('words_learned_today', String(d.wordsToday));
        }
        if (Array.isArray(d.weeklyActivity) && d.weeklyActivity.length === 7) {
          setWeeklyActivity(d.weeklyActivity);
          safeStorage.setItem('weekly_activity', JSON.stringify(d.weeklyActivity));
        }
        if (Array.isArray(d.history)) {
          const cleanHist = d.history.filter((it) => it && it.word && !it.isError).slice(0, 150);
          historyRef.current = cleanHist;
          setHistory(cleanHist);
          safeStorage.setItem('sat_vocab_history_v2', JSON.stringify(cleanHist));
        }
        if (Array.isArray(d.missedWords)) {
          setMissedWords(d.missedWords);
          safeStorage.setItem('sat_missed_words_v1', JSON.stringify(d.missedWords));
        }
        if (d.wordMastery && typeof d.wordMastery === 'object') {
          setWordMastery(d.wordMastery);
          safeStorage.setItem('sat_word_mastery_v1', JSON.stringify(d.wordMastery));
        }
        if (d.studentProfile && typeof d.studentProfile === 'object') {
          setStudentProfile(d.studentProfile);
          safeStorage.setItem('sat_student_profile_v1', JSON.stringify(d.studentProfile));
        }
        showNotification(`Khôi phục thành công tiến độ (${d.history?.length || 0} từ vựng, ${d.xp || 0} XP)!`, "success");
      } catch {
        showNotification("Không đọc được file JSON. Hãy chọn đúng file sao lưu đã tải trước đó!", "info");
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const addXP = (amount) => {
    if (!amount || amount <= 0) return;
    setXP((prevXP) => {
      const nextXP = prevXP + amount;
      safeStorage.setItem('user_xp', String(nextXP));
      return nextXP;
    });
    showNotification(`+${amount} XP`, 'success');
  };

  const claimDailyBonus = () => {
    addXP(XP_REWARDS.DAILY_LOGIN);
    setShowDailyBonus(false);
  };

  const getCurrentRank = () => {
    return [...RANKS].reverse().find((r) => level >= r.level) || RANKS[0];
  };

  const getLeaderboard = () => {
    const currentUser = { name: "Bạn", xp, id: "me", isUser: true };
    return [...MOCK_LEADERBOARD, currentUser].sort((a, b) => b.xp - a.xp).slice(0, 5);
  };

  const updateWordsToday = (increment = 1) => {
    if (!increment || increment <= 0) return;
    const prev = wordsTodayRef.current;
    const next = prev + increment;
    wordsTodayRef.current = next;
    setWordsToday(next);
    safeStorage.setItem('words_learned_today', String(next));
    if (prev < DAILY_GOAL && next >= DAILY_GOAL) {
      addXP(XP_REWARDS.DAILY_GOAL_MET);
      showNotification(`Hoàn thành mục tiêu ${DAILY_GOAL} từ/ngày! +${XP_REWARDS.DAILY_GOAL_MET} XP`, 'success');
    }
  };

  const mergeToHistory = (items) => {
    const validItems = items.filter((it) => it && it.word && !it.isError);
    if (validItems.length === 0) return;

    const map = new Map(historyRef.current.map((h) => [h.word.toLowerCase(), h]));
    let newlyAddedCount = 0;
    validItems.forEach((item) => {
      const key = item.word.toLowerCase();
      if (!map.has(key)) newlyAddedCount += 1;
      map.set(key, item);
    });
    const updated = Array.from(map.values()).slice(0, 120);
    historyRef.current = updated;
    setHistory(updated);
    safeStorage.setItem('sat_vocab_history_v2', JSON.stringify(updated));
    fetch('/api/vocabulary/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: validItems.slice(0, 60) }),
    }).catch(() => {});

    if (newlyAddedCount > 0) {
      updateWordsToday(newlyAddedCount);
      addXP(Math.min(newlyAddedCount * XP_REWARDS.SEARCH, 150));
    }
  };

  // Xuất file Excel chuẩn gốc (.xlsx) — mở trực tiếp bằng Microsoft Excel (mọi ngôn ngữ) & Google Sheets không lỗi cột/font
  const exportToExcel = (sourceItems = null, filePrefix = 'SAT_Thu_Khoa_Vocab') => {
    const targetItems = (Array.isArray(sourceItems) ? sourceItems : history).filter(
      (item) => item && item.word && !item.isError
    );

    if (targetItems.length === 0) {
      showNotification("Chưa có từ vựng hợp lệ nào để xuất file Excel!", "info");
      return;
    }

    try {
      const headers = [
        "STT",
        "Từ vựng",
        "Từ loại",
        "Phiên âm IPA",
        "Sắc thái (Tone)",
        "Định nghĩa EN (SAT)",
        "Nghĩa Tiếng Việt (SAT)",
        "Từ đồng nghĩa",
        "Gốc từ (Origin)",
        "Ví dụ SAT"
      ];
      const colWidths = [6, 20, 10, 16, 16, 36, 36, 24, 34, 46];

      const rows = targetItems.map((item, idx) => {
        const conn =
          item.connotation === 'positive'
            ? 'Tích cực (+)'
            : item.connotation === 'negative'
              ? 'Tiêu cực (-)'
              : 'Trung tính (0)';
        const syns = Array.isArray(item.synonyms) ? item.synonyms.join(', ') : '';
        const ex = item.examples?.[0]?.text || '';
        return [
          idx + 1,
          item.word || '',
          item.type || '',
          item.phonetic || '',
          conn,
          item.meaning_en || '',
          item.vietnamese || '',
          syns,
          item.origin || '',
          ex
        ];
      });

      const blob = buildNativeXlsxBlob(headers, rows, colWidths, 'SAT Thu Khoa');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.setAttribute('href', url);
      link.setAttribute('download', `${sanitizeFilename(filePrefix)}_${dateStr}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showNotification(`Đã xuất ${targetItems.length} từ ra file Excel (.xlsx) chuẩn — mở trực tiếp không lỗi font/cột!`, "success");
    } catch {
      showNotification("Không thể tạo file Excel trên trình duyệt này. Vui lòng thử lại!", "info");
    }
  };

  // --- GEMINI API CALLER WITH MODEL FALLBACK & RETRY BACKOFF ---
  const callGeminiWithRetry = async (prompt, options = {}) => {
    const { maxRetries = 2, useSearchGrounding = false } = options;
    const activeKey = (customApiKey || "").trim();
    let lastStatus = 0;

    for (const model of GEMINI_MODELS) {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(activeKey)}`;
          const payload = {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.35,
              ...(useSearchGrounding ? {} : { responseMimeType: "application/json" })
            },
            ...(useSearchGrounding ? { tools: [{ google_search: {} }] } : {})
          };

          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });

          if (!response.ok) {
            lastStatus = response.status;
            if ((response.status === 429 || response.status >= 500) && attempt < maxRetries) {
              await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
              continue;
            }
            break; // Thử model dự phòng tiếp theo
          }

          const raw = await response.json();
          const text = raw?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || "")
            .join("\n")
            .trim();

          const parsed = safeParseJSON(text);
          if (parsed) {
            setQuotaLimitHit(false);
            return { ok: true, data: parsed, model };
          }
        } catch {
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
            continue;
          }
        }
      }
    }
    if (lastStatus === 429 || lastStatus === 403) {
      setQuotaLimitHit(true);
    }
    return { ok: false, data: null, status: lastStatus };
  };

  // --- HELPER: GHI NHẬN TỪ LÀM SAI ĐỂ ƯU TIÊN CHO BUỔI TỔNG ÔN ---
  const recordMissedWord = (word) => {
    const clean = String(word || "").trim().toLowerCase();
    if (!clean) return;
    setMissedWords((prev) => {
      const updated = [clean, ...prev.filter((w) => w !== clean)].slice(0, 150);
      safeStorage.setItem('sat_missed_words_v1', JSON.stringify(updated));
      return updated;
    });
  };

  // --- HELPER: SINH DANH SÁCH TỪ TỔNG ÔN TỰ ĐỘNG CHO BUỔI REVIEW ---
  const buildReviewWords = (reviewConfig) => {
    if (!reviewConfig) return [];
    const { sourceLevel, fromSession, toSession, count = 25, priorityCategories = [] } = reviewConfig;

    const sourceDecks = VOCAB_COM_CURRICULUM.filter(
      (d) =>
        d.level === sourceLevel &&
        d.sessionNumber >= fromSession &&
        d.sessionNumber <= toSession &&
        Array.isArray(d.words) &&
        d.words.length > 0
    );

    const priorityPool = [];
    const normalPool = [];
    sourceDecks.forEach((d) => {
      const isPriority = priorityCategories.length === 0 || priorityCategories.includes(d.category);
      d.words.forEach((w) => {
        if (isPriority) priorityPool.push(w);
        else normalPool.push(w);
      });
    });

    const allUnique = dedupeWords([...priorityPool, ...normalPool]);
    const allSet = new Set(allUnique);

    // 1. Ưu tiên tối đa các từ học sinh gắn nhãn "Hay quên" (SRS) & các từ từng làm sai
    const srsHardInRange = Object.entries(wordMastery)
      .filter(([w, st]) => st === 'hard' && allSet.has(w))
      .map(([w]) => w);
    const missedInRange = missedWords.filter((w) => allSet.has(w));
    const selected = dedupeWords([...srsHardInRange, ...missedInRange]).slice(0, count);
    const selectedSet = new Set(selected);

    // 2. Bổ sung ngẫu nhiên từ nhóm ưu tiên (Tone / Multiple-Meaning / Grade 12...)
    const remainingPriority = shuffleArray(dedupeWords(priorityPool).filter((w) => !selectedSet.has(w)));
    for (const w of remainingPriority) {
      if (selected.length >= count) break;
      selected.push(w);
      selectedSet.add(w);
    }

    // 3. Bổ sung từ nhóm còn lại nếu chưa đủ số lượng
    const remainingNormal = shuffleArray(dedupeWords(normalPool).filter((w) => !selectedSet.has(w)));
    for (const w of remainingNormal) {
      if (selected.length >= count) break;
      selected.push(w);
      selectedSet.add(w);
    }

    return selected;
  };

  // --- AI FETCH: SINGLE WORD (CHUẨN DIGITAL SAT + QUIZ CHỐNG LÀM MÒ & CHỐNG NHIỄU ĐỒNG NGHĨA) ---
  const fetchSingleWordAI = async (word, category = 'general') => {
    const categoryInstruction =
      category === 'multiple_meaning'
        ? '- ĐẶC BIỆT (Multiple-Meaning Words): BẮT BUỘC ưu tiên nghĩa học thuật / nghĩa thứ cấp hay thi trong SAT Words in Context (ví dụ: "sound" = hợp lý/vững chắc, "plastic" = dễ uốn nắn, "wanting" = thiếu sót, "sanction" = phê chuẩn hoặc trừng phạt).'
        : category === 'math'
          ? '- ĐẶC BIỆT (SAT Math): Giải thích đúng theo thuật ngữ Toán học SAT. Trường "synonyms" ĐỂ MẢNG RỖNG [].'
          : category === 'tone'
            ? '- ĐẶC BIỆT (Words to Capture Tone): Kiểm tra thật chuẩn sắc thái "connotation" (positive / negative / neutral) theo giọng điệu tác giả trên SAT Reading.'
            : category === 'archaic'
              ? '- ĐẶC BIỆT (Archaic English): Giải thích nghĩa tương đương trong tiếng Anh hiện đại. Trường "synonyms" ĐỂ MẢNG RỖNG [].'
              : category === 'hard_sat' || category === 'level_d'
                ? '- ĐẶC BIỆT (Digital SAT Module 2 Hard / 1500–1600): Ưu tiên nghĩa học thuật, nghĩa bóng hoặc nghĩa thứ cấp tinh tế hay ra trong Module 2 Hard. Câu ví dụ phải mang phong cách bài đọc Digital SAT (lập luận khoa học, lịch sử, xã hội hoặc văn học).'
                : category === 'specialized'
                  ? '- ĐẶC BIỆT (Thuật ngữ chuyên ngành SAT): Giải thích chính xác trong bối cảnh khoa học/xã hội học thuật. Nếu là thuật ngữ chuyên ngành hẹp không có từ đồng nghĩa tương đương thì ĐỂ TRỐNG "synonyms": [].'
                  : '- Ưu tiên nghĩa học thuật chuẩn Digital SAT, sát ngữ cảnh đoạn văn đọc hiểu.';

    const prompt = `
Bạn là chuyên gia luyện thi Digital SAT của trung tâm SAT Thủ Khoa Đức An. Hãy phân tích từ tiếng Anh: "${word}".
${categoryInstruction}
Trả về ĐÚNG 1 đối tượng JSON thuần (không markdown, không giải thích ngoài JSON) theo cấu trúc sau:
{
  "word": "${word.toLowerCase()}",
  "phonetic": "/phiên âm IPA/",
  "type": "n. / v. / adj. / adv.",
  "meaning_en": "Định nghĩa tiếng Anh ngắn gọn (6-14 từ) chuẩn Digital SAT",
  "connotation": "positive | negative | neutral (CHỈ chọn đúng 1 trong 3 giá trị này)",
  "connotationNote": "Mô tả cực ngắn 5-10 chữ tiếng Việt về sắc thái",
  "vietnamese": "Nghĩa tiếng Việt tự nhiên, sát ngữ cảnh bài thi Digital SAT",
  "origin": "Nguồn gốc từ nguyên (Etymology) súc tích bằng tiếng Việt dễ nhớ",
  "blurb": "Giải thích sắc thái nghĩa, cách dùng thực tế trên SAT và mẹo ghi nhớ nhanh (2-3 câu tiếng Việt)",
  "confusables": [
    {
      "word": "1 từ tiếng Anh dễ nhầm mặt chữ hoặc sắc thái trên SAT",
      "meaning": "Nghĩa tiếng Việt ngắn gọn",
      "trap": "Chỉ rõ bẫy SAT trong 1 câu tiếng Việt"
    }
  ],
  "synonyms": ${category === 'math' || category === 'archaic' ? '[]' : '["synonym1", "synonym2", "synonym3"]'},
  "antonyms": ${category === 'math' || category === 'archaic' ? '[]' : '["antonym1", "antonym2"]'},
  "examples": [
    {"type": "Digital SAT Context", "source": "Academic Passage", "text": "1 câu ví dụ ngắn phong cách Digital SAT có chứa từ này."},
    {"type": "Classic Literature", "source": "SAT Reading Practice", "text": "Câu ví dụ văn học tiếng Anh."}
  ],
  "quizzes": [
    {
      "level": "Dễ",
      "questionType": "Nghĩa trong ngữ cảnh (Words in Context)",
      "hint": "Gợi ý tư duy 1 câu ngắn bằng tiếng Việt dựa vào manh mối ngữ cảnh (KHÔNG lộ đáp án)",
      "question": "Đưa 1 câu học thuật tiếng Anh CÓ SẴN từ '${word}' trong ngoặc kép, sau đó hỏi: As used in the sentence, what does '${word}' most nearly mean?",
      "options": ["Từ/cụm tiếng Anh đúng ngữ cảnh (KHÔNG lặp lại từ gốc)", "Đáp án nhiễu 1 (khác hẳn nghĩa)", "Đáp án nhiễu 2 (trái sắc thái)", "Đáp án nhiễu 3 (khác ngữ cảnh)"],
      "answer": "Khớp chính xác 100% với đáp án đúng duy nhất trong options",
      "explanation": "Giải thích bằng tiếng Việt tại sao đáp án đúng khớp ngữ cảnh và 3 đáp án nhiễu sai ở điểm nào."
    },
    {
      "level": "Trung bình",
      "questionType": "Tình huống & Sắc thái (Scenario / Tone)",
      "hint": "Gợi ý tư duy 1 câu ngắn bằng tiếng Việt về bản chất hoặc sắc thái (+ / - / 0) của từ (KHÔNG lộ đáp án)",
      "question": "Chọn 1 trong 2 kiểu hỏi đa dạng: (A) Which of the following situations best exemplifies '${word}'? HOẶC (B) An author describing a subject as '${word}' most likely views it with which attitude/logic?",
      "options": ["Phương án đúng ngắn gọn bằng tiếng Anh", "Phương án nhiễu 1 khác hẳn bản chất", "Phương án nhiễu 2 ngược sắc thái", "Phương án nhiễu 3 lệch ngữ cảnh"],
      "answer": "Khớp chính xác 100% với phương án đúng duy nhất",
      "explanation": "Giải thích bằng tiếng Việt mối liên hệ giữa đáp án đúng với sắc thái/bản chất của từ '${word}'."
    },
    {
      "level": "Khó",
      "questionType": "Bẫy dùng từ Module 2 Hard (SAT Usage Trap)",
      "hint": "Gợi ý tư duy 1 câu ngắn bằng tiếng Việt nhắc học sinh kiểm tra từ loại, collocation và sắc thái học thuật (KHÔNG lộ đáp án)",
      "question": "Which sentence uses '${word}' MOST ACCURATELY in an academic Digital SAT context?",
      "options": [
        "Câu 1 CÓ CHỨA từ '${word}' (chỉ 1 trong 4 câu dùng đúng hoàn toàn)",
        "Câu 2 CÓ CHỨA từ '${word}' (sai sắc thái/ngữ cảnh)",
        "Câu 3 CÓ CHỨA từ '${word}' (sai từ loại/collocation)",
        "Câu 4 CÓ CHỨA từ '${word}' (nhầm nghĩa với từ dễ nhầm)"
      ],
      "answer": "Khớp chính xác 100% với câu dùng đúng duy nhất trong options",
      "explanation": "Phân tích rõ bằng tiếng Việt tại sao câu đúng chuẩn SAT và lỗi sai bẫy của 3 câu còn lại."
    }
  ],
  "suggestions": ["Word1", "Word2", "Word3"]
}
QUY TẮC BẮT BUỘC VỀ QUIZ (CHỐNG LÀM MÒ & CHỐNG NHIỄU):
- BẮT BUỘC trả về ĐÚNG 3 câu hỏi tăng dần độ khó: Dễ → Trung bình → Khó, với 3 kiểu hỏi hoàn toàn khác nhau.
- TUYỆT ĐỐI KHÔNG tạo câu điền khuyết mà đáp án đúng chính là từ "${word}".
- 4 đáp án trong mỗi câu phải HOÀN TOÀN KHÁC NHAU, KHÔNG lặp đáp án và KHÔNG dùng từ đồng nghĩa quá sát làm đáp án nhiễu gây ra 2 đáp án đúng.
- "suggestions", "synonyms", "antonyms" CHỈ chứa từ tiếng Anh thuần, KHÔNG kèm nghĩa.
`;

    const res = await callGeminiWithRetry(prompt);
    if (res.ok && res.data && !Array.isArray(res.data)) {
      return normalizeWordData(res.data, word);
    }
    try {
      const freeRes = await fetch('/api/vocabulary?word=' + encodeURIComponent(word));
      if (freeRes.ok) {
        const freeData = await freeRes.json();
        if (freeData && freeData.word) return normalizeWordData(freeData, word);
      }
    } catch {}
    return null;
  };

  // --- AI FETCH: BATCH 3 WORDS (ĐẢM BẢO ĐỦ 3 TẦNG QUIZ ĐA DẠNG CHO MỌI TỪ TRONG BULK SEARCH) ---
  const fetchBatchWordsAI = async (wordsBatch, category = 'general') => {
    const categoryInstruction =
      category === 'multiple_meaning'
        ? 'ĐẶC BIỆT (Multiple-Meaning Words): Ưu tiên nghĩa học thuật / nghĩa thứ cấp hay thi trong SAT Words in Context.'
        : category === 'math'
          ? 'ĐẶC BIỆT (SAT Math): Giải thích chuẩn thuật ngữ Toán học SAT và để "synonyms": [], "antonyms": [].'
          : category === 'tone'
            ? 'ĐẶC BIỆT (Words to Capture Tone): Đảm bảo trường "connotation" (positive / negative / neutral) chuẩn xác 100%.'
            : category === 'archaic'
              ? 'ĐẶC BIỆT (Archaic English): Giải thích nghĩa cổ điển tương đương tiếng Anh hiện đại và để "synonyms": [].'
              : category === 'hard_sat' || category === 'level_d'
                ? 'ĐẶC BIỆT (Digital SAT Module 2 Hard / 1500–1600): Ưu tiên nghĩa học thuật / nghĩa bóng / nghĩa thứ cấp hay thi Module 2 Hard; ví dụ theo văn phong bài đọc lập luận khoa học, lịch sử, xã hội hoặc văn học.'
                : category === 'specialized'
                  ? 'ĐẶC BIỆT (Chuyên ngành học thuật): Giải thích chuẩn thuật ngữ chuyên ngành; nếu là danh từ/thuật ngữ chuyên biệt không có đồng nghĩa sát thì để "synonyms": [].'
                  : 'Ưu tiên nghĩa học thuật chuẩn Digital SAT.';

    const prompt = `
Bạn là chuyên gia luyện thi Digital SAT (SAT Thủ Khoa Đức An). Hãy phân tích danh sách ${wordsBatch.length} từ tiếng Anh sau: ${JSON.stringify(wordsBatch)}.
${categoryInstruction}
Trả về ĐÚNG 1 MẢNG JSON gồm đúng ${wordsBatch.length} đối tượng (theo đúng thứ tự các từ đã cho, không markdown, không văn bản thừa).
Mỗi đối tượng có cấu trúc:
{
  "word": "từ gốc viết thường",
  "phonetic": "/IPA/",
  "type": "n./v./adj./adv.",
  "meaning_en": "Định nghĩa tiếng Anh ngắn gọn (6-14 từ) chuẩn Digital SAT",
  "connotation": "positive | negative | neutral",
  "connotationNote": "Ghi chú sắc thái cực ngắn bằng tiếng Việt (5-8 chữ)",
  "vietnamese": "Nghĩa tiếng Việt tự nhiên, sát ngữ cảnh SAT",
  "origin": "Gốc từ (Etymology) ngắn gọn bằng tiếng Việt",
  "blurb": "Giải thích sắc thái và cách dùng trong bài thi SAT (1-2 câu tiếng Việt)",
  "confusables": [
    {"word": "1 từ dễ nhầm mặt chữ hoặc nhầm sắc thái", "meaning": "nghĩa ngắn", "trap": "bẫy SAT trong 1 câu ngắn"}
  ],
  "synonyms": ${category === 'math' || category === 'archaic' ? '[]' : '["word1", "word2", "word3"]'},
  "antonyms": ${category === 'math' || category === 'archaic' ? '[]' : '["word1", "word2"]'},
  "examples": [
    {"type": "Digital SAT Context", "source": "SAT Reading Practice", "text": "1 câu ví dụ ngắn phong cách Digital SAT có chứa từ này."}
  ],
  "quizzes": [
    {
      "level": "Dễ",
      "questionType": "Nghĩa trong ngữ cảnh (Words in Context)",
      "hint": "Gợi ý tư duy 1 câu ngắn bằng tiếng Việt (không lộ đáp án)",
      "question": "Câu văn tiếng Anh CÓ SẴN từ mục tiêu trong ngoặc kép, kèm câu hỏi: As used in the sentence, what does '[từ mục tiêu]' most nearly mean?",
      "options": ["Đáp án đúng tiếng Anh (KHÔNG lặp từ gốc)", "Nhiễu 1 (khác hẳn nghĩa)", "Nhiễu 2 (trái sắc thái)", "Nhiễu 3 (khác ngữ cảnh)"],
      "answer": "Khớp chính xác 100% với 1 trong 4 options",
      "explanation": "Giải thích ngắn gọn bằng tiếng Việt."
    },
    {
      "level": "Trung bình",
      "questionType": "Tình huống & Sắc thái (Scenario / Tone)",
      "hint": "Gợi ý tư duy 1 câu ngắn bằng tiếng Việt về sắc thái/bản chất từ (không lộ đáp án)",
      "question": "Which situation or author's attitude BEST exemplifies '[từ mục tiêu]'?",
      "options": ["Tình huống/thái độ đúng ngắn gọn bằng tiếng Anh", "Nhiễu 1 khác bản chất", "Nhiễu 2 trái sắc thái", "Nhiễu 3 lệch ngữ cảnh"],
      "answer": "Khớp chính xác 100% với 1 trong 4 options",
      "explanation": "Giải thích ngắn gọn bằng tiếng Việt."
    },
    {
      "level": "Khó",
      "questionType": "Bẫy dùng từ Module 2 Hard (Usage Trap)",
      "hint": "Gợi ý kiểm tra từ loại, collocation và sắc thái học thuật (không lộ đáp án)",
      "question": "Which sentence uses '[từ mục tiêu]' MOST ACCURATELY in an academic SAT context?",
      "options": [
        "Câu 1 chứa từ mục tiêu (duy nhất 1 câu đúng chuẩn SAT)",
        "Câu 2 chứa từ mục tiêu (bẫy sai sắc thái)",
        "Câu 3 chứa từ mục tiêu (bẫy sai từ loại/collocation)",
        "Câu 4 chứa từ mục tiêu (bẫy nhầm nghĩa)"
      ],
      "answer": "Khớp chính xác 100% với câu duy nhất dùng đúng trong 4 options",
      "explanation": "Giải thích ngắn gọn bằng tiếng Việt tại sao câu đúng và 3 câu kia bị gài bẫy."
    }
  ],
  "suggestions": ["RelatedSATWord1", "RelatedSATWord2", "RelatedSATWord3"]
}
QUY TẮC BẮT BUỘC: Mỗi từ PHẢI có ĐÚNG 3 câu hỏi (Dễ → Trung bình → Khó) với 3 kiểu hỏi khác nhau; không ra câu điền khuyết mà đáp án đúng là từ gốc; 4 đáp án khác nhau hoàn toàn và KHÔNG dùng từ đồng nghĩa quá sát làm phương án nhiễu.
`;

    const res = await callGeminiWithRetry(prompt);
    if (res.ok && Array.isArray(res.data)) {
      return wordsBatch.map((w, idx) => {
        const matched =
          res.data.find((d) => d && String(d.word || "").toLowerCase() === w.toLowerCase()) ||
          res.data[idx];
        return matched ? normalizeWordData(matched, w) : null;
      });
    }
    return wordsBatch.map(() => null);
  };

  // --- AI REGENERATE: TẠO BỘ 3 CÂU HỎI MỚI ĐA DẠNG CHO THÁP KIẾN THỨC SAT ---
  const handleRegenerateQuiz = async (wordItem) => {
    if (!wordItem || wordItem.isError) return;
    const wordKey = wordItem.word.toLowerCase();
    setRegeneratingQuizWord(wordKey);

    const prompt = `
Bạn là chuyên gia ra đề Digital SAT của trung tâm SAT Thủ Khoa Đức An.
Hãy tạo 1 bộ gồm ĐÚNG 3 câu hỏi MỚI HOÀN TOÀN (không trùng câu cũ), mức độ khó tăng dần và kiểu hỏi ĐA DẠNG cho từ: "${wordItem.word}" (${wordItem.type} — nghĩa SAT: ${wordItem.vietnamese}, sắc thái: ${wordItem.connotation}).

Trả về ĐÚNG 1 MẢNG JSON gồm 3 đối tượng (không markdown, không văn bản ngoài JSON):
[
  {
    "level": "Dễ",
    "questionType": "Ngữ cảnh học thuật (Words in Context)",
    "hint": "Gợi ý tư duy 1 câu tiếng Việt (không lộ đáp án)",
    "question": "Một câu văn khoa học/lịch sử mới CÓ CHỨA '${wordItem.word}' trong ngoặc kép, hỏi: As used in this passage, '${wordItem.word}' most nearly means...",
    "options": ["Đáp án đúng (KHÔNG lặp từ gốc)", "Nhiễu 1", "Nhiễu 2", "Nhiễu 3"],
    "answer": "Khớp chính xác 100% với 1 trong 4 options",
    "explanation": "Giải thích chi tiết bằng tiếng Việt."
  },
  {
    "level": "Trung bình",
    "questionType": "Logic tương phản & Sắc thái (Contrast / Tone)",
    "hint": "Gợi ý tư duy 1 câu tiếng Việt tập trung vào từ nối tương phản hoặc sắc thái (không lộ đáp án)",
    "question": "Câu hỏi yêu cầu xác định thái độ tác giả HOẶC vế tương phản/tình huống phù hợp nhất với '${wordItem.word}' (bằng tiếng Anh chuẩn SAT).",
    "options": ["Phương án đúng", "Nhiễu 1", "Nhiễu 2", "Nhiễu 3"],
    "answer": "Khớp chính xác 100% với 1 trong 4 options",
    "explanation": "Giải thích chi tiết bằng tiếng Việt."
  },
  {
    "level": "Khó",
    "questionType": "Bẫy Module 2 Hard (Usage & Nuance Trap)",
    "hint": "Gợi ý kiểm tra collocation, từ loại và bẫy sắc thái (không lộ đáp án)",
    "question": "Which of the following sentences uses '${wordItem.word}' with COMPLETE grammatical and contextual precision?",
    "options": [
      "Câu học thuật 1 có chứa '${wordItem.word}'",
      "Câu học thuật 2 có chứa '${wordItem.word}'",
      "Câu học thuật 3 có chứa '${wordItem.word}'",
      "Câu học thuật 4 có chứa '${wordItem.word}'"
    ],
    "answer": "Khớp chính xác 100% với câu duy nhất dùng đúng trong 4 options",
    "explanation": "Phân tích rõ bằng tiếng Việt câu đúng và lỗi bẫy của 3 câu sai."
  }
]
QUY TẮC: 4 đáp án khác nhau hoàn toàn, không dùng từ đồng nghĩa quá sát gây 2 đáp án đúng, không lặp lại từ gốc ở câu Dễ.
`;

    const res = await callGeminiWithRetry(prompt, { maxRetries: 1 });
    if (res.ok && Array.isArray(res.data) && res.data.length >= 3) {
      const normalized = normalizeWordData({ ...wordItem, quizzes: res.data.slice(0, 3) }, wordItem.word);
      if (normalized && normalized.quizzes.length >= 3) {
        setResultsList((prev) =>
          prev.map((item) => (item.word.toLowerCase() === wordKey ? normalized : item))
        );
        mergeToHistory([normalized]);
        setQuizIndexMap((prev) => ({ ...prev, [wordKey]: 0 }));
        setQuizOpenMap((prev) => ({ ...prev, [wordKey]: true }));
        setQuizStatusMap((prev) => {
          const next = { ...prev };
          delete next[`${wordKey}_0`];
          delete next[`${wordKey}_1`];
          delete next[`${wordKey}_2`];
          return next;
        });
        setQuizSelectedMap((prev) => {
          const next = { ...prev };
          delete next[`${wordKey}_0`];
          delete next[`${wordKey}_1`];
          delete next[`${wordKey}_2`];
          return next;
        });
        setQuizWrongOptionsMap((prev) => {
          const next = { ...prev };
          delete next[`${wordKey}_0`];
          delete next[`${wordKey}_1`];
          delete next[`${wordKey}_2`];
          return next;
        });
        setQuizHintOpenMap((prev) => {
          const next = { ...prev };
          delete next[`${wordKey}_0`];
          delete next[`${wordKey}_1`];
          delete next[`${wordKey}_2`];
          return next;
        });
        showNotification(`Đã tạo bộ 3 câu hỏi mới cho từ "${wordItem.word}"!`, "success");
      } else {
        showNotification("Chưa tạo được bộ câu hỏi mới, bạn thử bấm lại sau vài giây nhé!", "info");
      }
    } else {
      showNotification("AI đang bận tạo câu hỏi mới, bạn thử bấm lại nhé!", "info");
    }
    setRegeneratingQuizWord(null);
  };

  // --- FEATURE 1.3: ACTIVE RECALL SENTENCE GRADING ---
  const handleCheckSentence = async (wordItem) => {
    const key = wordItem.word.toLowerCase();
    const userSentence = (sentenceInputs[key] || "").trim();
    if (userSentence.length < 8) {
      showNotification("Hãy viết 1 câu tiếng Anh đầy đủ (ít nhất 8 ký tự) nhé!", "info");
      return;
    }

    setCheckingSentenceWord(key);
    const prompt = `
Bạn là giáo viên luyện thi Digital SAT của SAT Thủ Khoa Đức An. Học sinh đang luyện đặt câu với từ "${wordItem.word}" (loại từ: ${wordItem.type}, sắc thái: ${wordItem.connotation}, nghĩa SAT: ${wordItem.vietnamese}).
Câu học sinh viết: "${userSentence}"

Hãy chấm điểm câu này và trả về ĐÚNG 1 JSON thuần (không markdown):
{
  "score": 8,
  "grammarOk": true,
  "connotationOk": true,
  "feedback": "Nhận xét chi tiết, thân thiện bằng tiếng Việt (2-3 câu): dùng đúng nghĩa và sắc thái SAT chưa, có lỗi ngữ pháp/collocation không.",
  "upgradedSentence": "1 câu viết lại hay hơn, tự nhiên và học thuật chuẩn Digital SAT có dùng từ '${wordItem.word}'."
}
`;
    const res = await callGeminiWithRetry(prompt, { maxRetries: 1 });
    if (res.ok && res.data && typeof res.data.score !== 'undefined') {
      const score = Math.max(0, Math.min(10, Number(res.data.score) || 0));
      const alreadyRewarded = sentenceFeedbacks[key]?.rewarded;
      const shouldReward = score >= 7 && !alreadyRewarded;

      setSentenceFeedbacks((prev) => ({
        ...prev,
        [key]: {
          score,
          grammarOk: Boolean(res.data.grammarOk),
          connotationOk: Boolean(res.data.connotationOk),
          feedback: String(res.data.feedback || ""),
          upgradedSentence: String(res.data.upgradedSentence || ""),
          rewarded: alreadyRewarded || shouldReward
        }
      }));

      if (shouldReward) {
        addXP(XP_REWARDS.SENTENCE_PASS);
        updateDailyStat((s) => ({ sentencesPassed: s.sentencesPassed + 1 }));
        showNotification(`Đạt ${score}/10 điểm đặt câu SAT! +${XP_REWARDS.SENTENCE_PASS} XP`, 'success');
      }
    } else {
      showNotification("AI đang bận chấm bài, bạn thử bấm lại sau vài giây nhé!", "info");
    }
    setCheckingSentenceWord(null);
  };

  // --- FEATURE 1.2: MINI-TEST TỔNG HỢP ---
  const startMiniTest = (sourceItems = null) => {
    const pool = sourceItems || resultsList;
    const validWords = (pool || []).filter((item) => item && !item.isError && item.word && item.vietnamese);

    if (validWords.length < 2) {
      showNotification("Cần ít nhất 2 từ vựng hợp lệ để tạo Mini-Test tổng hợp!", "info");
      return;
    }

    const shuffled = shuffleArray(validWords);
    const questions = [];

    // Phần 1: Ghép nghĩa nhanh (tối đa 4 câu — chống nhiễu đồng nghĩa sát)
    const meaningTargets = shuffled.slice(0, Math.min(4, shuffled.length));
    meaningTargets.forEach((item) => {
      const options = [item.vietnamese];
      const synSet = new Set((item.synonyms || []).map((s) => s.toLowerCase()));
      const distractors = shuffleArray(
        [...validWords, ...history].filter(
          (w) =>
            w &&
            !w.isError &&
            w.vietnamese &&
            w.vietnamese.toLowerCase() !== item.vietnamese.toLowerCase() &&
            !synSet.has(w.word.toLowerCase())
        )
      );
      for (const d of distractors) {
        if (options.length >= 4) break;
        if (!options.some((o) => o.toLowerCase() === d.vietnamese.toLowerCase())) {
          options.push(d.vietnamese);
        }
      }
      while (options.length < 4) {
        options.push(`Phương án nhiễu khác #${options.length}`);
      }
      questions.push({
        type: 'meaning',
        typeLabel: 'Ghép nghĩa nhanh',
        word: item.word,
        prompt: `Nghĩa SAT chính xác nhất của từ "${item.word}" (${item.type}) là gì?`,
        options: shuffleArray(options),
        answer: item.vietnamese,
        explanation: `${item.word} (${item.phonetic}): ${item.vietnamese}. ${item.blurb}`
      });
    });

    // Phần 2: Nhận diện Sắc thái từ (Connotation) (tối đa 3 câu)
    const connTargets = shuffled.slice(0, Math.min(3, shuffled.length));
    const connLabelMap = {
      positive: "Tích cực (+)",
      negative: "Tiêu cực (-)",
      neutral: "Trung tính (0)"
    };
    connTargets.forEach((item) => {
      const ans = connLabelMap[item.connotation] || "Trung tính (0)";
      questions.push({
        type: 'connotation',
        typeLabel: 'Nhận diện Sắc thái (Tone)',
        word: item.word,
        prompt: `Trong bài thi Digital SAT, từ "${item.word}" thường mang sắc thái (Connotation) nào?`,
        options: ["Tích cực (+)", "Tiêu cực (-)", "Trung tính (0)"],
        answer: ans,
        explanation: item.connotationNote
          ? `"${item.word}" mang sắc thái ${ans}: ${item.connotationNote}.`
          : `"${item.word}" (${item.vietnamese}) thường dùng với sắc thái ${ans}.`
      });
    });

    // Phần 3: Câu hỏi ngữ cảnh & bẫy dùng từ SAT (tối đa 4 câu)
    const contextPool = shuffled.filter((item) => item.quizzes && item.quizzes.length > 0);
    contextPool.slice(0, 4).forEach((item) => {
      const q = item.quizzes[item.quizzes.length - 1] || item.quizzes[0];
      questions.push({
        type: 'context',
        typeLabel: q.questionType || 'SAT Words in Context',
        word: item.word,
        prompt: q.question,
        options: shuffleArray(q.options),
        answer: q.answer,
        explanation: q.explanation
      });
    });

    setMiniTestState({
      questions,
      currentIndex: 0,
      answers: {},
      isFinished: false,
      xpClaimed: false
    });
    setMiniTestOpen(true);
  };

  const handleMiniTestAnswer = (option) => {
    if (miniTestState.answers[miniTestState.currentIndex]) return;
    const currentQ = miniTestState.questions[miniTestState.currentIndex];
    if (currentQ && option.trim().toLowerCase() !== currentQ.answer.trim().toLowerCase()) {
      recordMissedWord(currentQ.word);
    }
    setMiniTestState((prev) => {
      if (prev.answers[prev.currentIndex]) return prev;
      return {
        ...prev,
        answers: { ...prev.answers, [prev.currentIndex]: option }
      };
    });
  };

  // --- VOCABULARY.COM & GOOGLE SHEET IMPORT HANDLERS ---
  const handleLoadDeckToBulk = (wordsArray, deckLabel, autoAnalyze = true, category = 'general') => {
    const uniqueWords = dedupeWords(wordsArray);
    const text = uniqueWords.join('\n');
    setBulkInput(text);
    setSearchMode('bulk');
    showNotification(`Đã nạp ${uniqueWords.length} từ từ "${deckLabel}"!`, "success");
    if (autoAnalyze) {
      handleBulkSearch(null, uniqueWords, category);
    }
  };

  const handleLoadArchaicPresets = () => {
    setActiveTab('study');
    setResultsList([...ARCHAIC_ENGLISH_PRESETS]);
    setActiveResultIndex(0);
    mergeToHistory(ARCHAIC_ENGLISH_PRESETS);
    showNotification("Đã nạp tức thì 22 từ Archaic English chuẩn hóa (không cần chờ AI)!", "success");
    if (window.innerWidth < 1024) {
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const handleStartReviewDeck = (deck) => {
    const reviewWords = buildReviewWords(deck.reviewConfig);
    if (reviewWords.length === 0) {
      showNotification("Không tìm thấy nguồn từ để tổng ôn!", "info");
      return;
    }
    const missedCount = reviewWords.filter((w) => missedWords.includes(w)).length;
    showNotification(
      missedCount > 0
        ? `Đã tổng hợp ${reviewWords.length} từ ôn tập (gồm ${missedCount} từ bạn từng làm sai)!`
        : `Đã tổng hợp ngẫu nhiên ${reviewWords.length} từ trọng tâm cho ${deck.badge}!`,
      "success"
    );
    handleLoadDeckToBulk(reviewWords, `${deck.badge} (Tổng ôn)`, true, 'general');
  };

  const handleImportVocabComUrl = async (e, urlOverride = null) => {
    if (e) e.preventDefault();
    const url = (urlOverride || vocabComUrl).trim();
    if (!url || !url.toLowerCase().includes('vocabulary.com')) {
      showNotification("Vui lòng dán đường link hợp lệ từ vocabulary.com/lists/...", "info");
      return;
    }
    if (urlOverride) setVocabComUrl(urlOverride);

    setImportingUrl(true);
    const prompt = `
Hãy dùng Google Search tìm trang danh sách từ vựng tại đường dẫn Vocabulary.com sau: ${url}
Trích xuất toàn bộ các từ vựng tiếng Anh có trong danh sách đó (tối đa 40 từ).
Trả về DUY NHẤT một mảng JSON gồm các chuỗi từ tiếng Anh thuần túy (ví dụ: ["accost", "ambivalent", "austere"]). Không thêm giải thích hay văn bản nào khác ngoài mảng JSON.
`;
    const res = await callGeminiWithRetry(prompt, { maxRetries: 2, useSearchGrounding: true });
    if (res.ok && res.data) {
      const rawArr = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data.words)
          ? res.data.words
          : [];
      const extracted = parseBulkWords(rawArr.join('\n'));
      if (extracted.length > 0) {
        setBulkInput(extracted.join('\n'));
        setSearchMode('bulk');
        showNotification(`Đã import thành công ${extracted.length} từ từ Vocabulary.com! Nhấn "Phân tích ngay" để bắt đầu.`, "success");
      } else {
        showNotification("Không đọc được từ trong link này. Mẹo: Mở link, bấm Ctrl+A -> Ctrl+C rồi dán thẳng vào ô Bulk Search nhé!", "info");
      }
    } else {
      showNotification("Link này bị chặn truy cập tự động. Bạn chỉ cần copy danh sách trên Vocabulary.com rồi dán vào Bulk Search — hệ thống sẽ tự lọc từ sạch sẽ!", "info");
    }
    setImportingUrl(false);
  };

  const handleSyncGoogleSheet = async (e, tabOverride = null) => {
    if (e) e.preventDefault();
    const targetUrl = sheetUrl.trim();
    const match = targetUrl.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!match) {
      showNotification("Đường link Google Sheets chưa đúng định dạng!", "info");
      return;
    }

    const sheetId = match[1];
    const tabToLoad = (tabOverride !== null ? tabOverride : sheetTabName).trim();
    if (tabOverride !== null) setSheetTabName(tabOverride);

    setSyncingSheet(true);
    setSheetLinksFound([]);
    try {
      const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${
        tabToLoad ? `&sheet=${encodeURIComponent(tabToLoad)}` : ''
      }`;
      const res = await fetch(csvUrl);
      if (!res.ok) throw new Error("SHEET_FETCH_FAILED");
      const csvText = await res.text();

      const urlMatches = csvText.match(/https?:\/\/(?:www\.)?vocabulary\.com\/lists\/[^\s"',)]+/gi) || [];
      const uniqueLinks = [...new Set(urlMatches)];
      if (uniqueLinks.length > 0) {
        setSheetLinksFound(uniqueLinks);
      }

      const cellLines = csvText
        .replace(/"/g, '\n')
        .split(/[\r\n,]+/)
        .map((c) => c.trim())
        .filter((c) => /^[a-zA-Z][a-zA-Z\s'-]{1,28}$/.test(c) && !/^https?$/i.test(c));
      const extractedWords = parseBulkWords(cellLines.join('\n'));

      if (extractedWords.length > 0 && uniqueLinks.length === 0) {
        setBulkInput(extractedWords.join('\n'));
        setSearchMode('bulk');
        showNotification(`Đã đồng bộ ${extractedWords.length} từ từ tab "${tabToLoad || 'Mặc định'}" sang Bulk Search!`, "success");
      } else if (uniqueLinks.length > 0) {
        showNotification(`Tìm thấy ${uniqueLinks.length} link Vocabulary.com & ${extractedWords.length} từ trong tab "${tabToLoad || 'Mặc định'}"!`, "success");
      } else {
        showNotification(`Không tìm thấy từ vựng trong tab "${tabToLoad}". Kiểm tra lại tên Tab hoặc quyền chia sẻ "Bất kỳ ai có đường liên kết"!`, "info");
      }
    } catch {
      showNotification("Trình duyệt không đọc trực tiếp được Google Sheet (có thể do quyền chia sẻ hoặc chặn CORS). Bạn có thể copy cột từ vựng trong Sheet rồi dán thẳng vào mục Bulk nhé!", "info");
    }
    setSyncingSheet(false);
  };

  // --- SEARCH HANDLERS ---
  const makeErrorItem = (word) => ({
    word,
    phonetic: "Chưa kết nối được",
    type: "N/A",
    connotation: "neutral",
    connotationNote: "",
    vietnamese: "Tạm thời quá tải — Nhấn 'Thử lại' bên dưới",
    origin: "Đang cập nhật...",
    blurb: "Hạn mức dùng chung đang quá tải do nhiều bạn cùng tra lúc này. Hãy nhấn nút 'Thử lại từ này' hoặc bấm 'Dùng thử Gemini Canvas' (góc dưới phải màn hình) để chạy bằng tài khoản Gemini cá nhân của bạn.",
    confusables: [],
    synonyms: [],
    antonyms: [],
    examples: [],
    quizzes: [],
    suggestions: [],
    isError: true
  });

  const handleSingleSearch = async (e, wordOverride = null) => {
    if (e) e.preventDefault();
    const raw = wordOverride || inputWord;
    const searchTerm = raw
      .replace(/[\(\[].*?[\)\]]/g, "")
      .replace(/[^a-zA-Z\s'-]/g, "")
      .trim();

    if (!searchTerm) return;

    if (wordOverride) {
      setInputWord(searchTerm);
      setSearchMode('single');
    }

    setActiveTab('study');

    // Kiểm tra ngay kho Archaic English chuẩn hóa sẵn
    const archaicMatch = ARCHAIC_ENGLISH_PRESETS.find(
      (a) => a.word.toLowerCase() === searchTerm.toLowerCase()
    );
    if (archaicMatch) {
      setResultsList([archaicMatch]);
      setActiveResultIndex(0);
      mergeToHistory([archaicMatch]);
      if (window.innerWidth < 1024) {
        setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      }
      return;
    }

    setLoading(true);
    setBulkProgress({ current: 0, total: 0, statusText: '' });

    const cached = history.find(
      (item) =>
        item.word.toLowerCase() === searchTerm.toLowerCase() &&
        !item.isError &&
        item.connotation &&
        item.quizVersion >= 4 &&
        (item.quizzes?.length || 0) >= 3
    );
    if (cached && cached.quizzes?.length >= 3) {
      setResultsList([cached]);
      setActiveResultIndex(0);
      setLoading(false);
      if (window.innerWidth < 1024) {
        setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      }
      return;
    }

    const aiResult = await fetchSingleWordAI(searchTerm, 'general');
    if (aiResult) {
      setResultsList([aiResult]);
      setActiveResultIndex(0);
      mergeToHistory([aiResult]);
    } else {
      setResultsList([makeErrorItem(searchTerm)]);
      setActiveResultIndex(0);
    }

    setLoading(false);
    if (window.innerWidth < 1024) {
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const handleBulkSearch = async (e, overrideWords = null, category = 'general') => {
    if (e) e.preventDefault();
    const words = overrideWords ? dedupeWords(overrideWords) : parseBulkWords(bulkInput);

    if (words.length === 0) {
      showNotification("Hãy dán ít nhất 1 từ tiếng Anh vào ô Bulk Search!", "info");
      return;
    }
    if (words.length > 50) {
      showNotification("Mỗi lần Bulk Search tối đa 50 từ (hệ thống tự lấy 50 từ đầu).", "info");
    }
    const targetWords = words.slice(0, 50);

    setActiveTab('study');
    setLoading(true);
    abortBulkRef.current = false;

    const archaicMap = new Map(ARCHAIC_ENGLISH_PRESETS.map((a) => [a.word.toLowerCase(), a]));
    const historyMap = new Map(
      history
        .filter((h) => !h.isError && h.connotation && h.quizVersion >= 4 && (h.quizzes?.length || 0) >= 3)
        .map((h) => [h.word.toLowerCase(), h])
    );

    const finalResults = new Array(targetWords.length).fill(null);
    const missingIndices = [];

    targetWords.forEach((w, idx) => {
      const lower = w.toLowerCase();
      const found = archaicMap.get(lower) || historyMap.get(lower);
      if (found) {
        finalResults[idx] = found;
      } else {
        missingIndices.push(idx);
      }
    });

    const cachedCount = targetWords.length - missingIndices.length;
    setBulkProgress({
      current: cachedCount,
      total: targetWords.length,
      statusText: cachedCount > 0 ? `Đã lấy nhanh ${cachedCount} từ từ bộ nhớ đệm...` : 'Đang khởi động AI phân tích theo nhóm...'
    });

    const initialVisible = finalResults.filter(Boolean);
    if (initialVisible.length > 0) {
      setResultsList([...initialVisible]);
      setActiveResultIndex(0);
    }

    // Gom lô 3 từ / 1 lần gọi API (đảm bảo đủ 3 tầng câu hỏi chi tiết không bị cắt JSON)
    const BATCH_SIZE = 3;
    const newlyFetched = [];

    for (let i = 0; i < missingIndices.length; i += BATCH_SIZE) {
      if (abortBulkRef.current) break;

      const chunkIndices = missingIndices.slice(i, i + BATCH_SIZE);
      const chunkWords = chunkIndices.map((idx) => targetWords[idx]);

      setBulkProgress({
        current: Math.min(targetWords.length, cachedCount + i),
        total: targetWords.length,
        statusText: `Đang phân tích nhóm: ${chunkWords.join(', ')}...`
      });

      const batchResults = await fetchBatchWordsAI(chunkWords, category);
      chunkIndices.forEach((origIdx, bIdx) => {
        if (batchResults[bIdx]) {
          finalResults[origIdx] = batchResults[bIdx];
          newlyFetched.push(batchResults[bIdx]);
        } else {
          finalResults[origIdx] = makeErrorItem(targetWords[origIdx]);
        }
      });

      const visibleSoFar = finalResults.filter(Boolean);
      setResultsList([...visibleSoFar]);
      setBulkProgress({
        current: Math.min(targetWords.length, cachedCount + i + chunkIndices.length),
        total: targetWords.length,
        statusText: `Đã xong ${Math.min(targetWords.length, cachedCount + i + chunkIndices.length)}/${targetWords.length} từ...`
      });

      if (i + BATCH_SIZE < missingIndices.length && !abortBulkRef.current) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    if (newlyFetched.length > 0) {
      mergeToHistory(newlyFetched);
    }

    const completedList = finalResults.filter(Boolean);
    setResultsList(completedList);
    setActiveResultIndex(0);
    setBulkProgress({ current: 0, total: 0, statusText: '' });
    setLoading(false);

    if (abortBulkRef.current) {
      showNotification(`Đã dừng giữa chừng. Đã giữ lại ${completedList.length} từ vừa phân tích.`, 'info');
    } else {
      const okCount = completedList.filter((r) => !r.isError).length;
      showNotification(`Hoàn tất phân tích ${okCount}/${completedList.length} từ!`, 'success');
    }

    if (window.innerWidth < 1024) {
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  };

  const handleRetrySingleFailed = async (indexToRetry) => {
    const item = resultsList[indexToRetry];
    if (!item) return;

    setRetryingWord(item.word);
    const fixed = await fetchSingleWordAI(item.word);
    if (fixed) {
      setResultsList((prev) => prev.map((r, i) => (i === indexToRetry ? fixed : r)));
      mergeToHistory([fixed]);
      showNotification(`Đã phân tích thành công từ "${item.word}"!`, "success");
    } else {
      showNotification(`Vẫn chưa kết nối được cho từ "${item.word}". Thử lại hoặc bấm "Gemini riêng" góc trên phải để dùng tài khoản cá nhân nhé!`, "info");
    }
    setRetryingWord(null);
  };

  const handleRetryAllFailed = async () => {
    const failedIndices = resultsList
      .map((item, idx) => (item.isError ? idx : -1))
      .filter((idx) => idx !== -1);

    if (failedIndices.length === 0) return;

    setLoading(true);
    abortBulkRef.current = false;
    const updatedList = [...resultsList];
    const fixedItems = [];

    for (let i = 0; i < failedIndices.length; i += 3) {
      if (abortBulkRef.current) break;
      const chunkIdxs = failedIndices.slice(i, i + 3);
      const chunkWords = chunkIdxs.map((idx) => updatedList[idx].word);

      setBulkProgress({
        current: i,
        total: failedIndices.length,
        statusText: `Đang thử lại: ${chunkWords.join(', ')}...`
      });

      const batch = await fetchBatchWordsAI(chunkWords);
      chunkIdxs.forEach((origIdx, bIdx) => {
        if (batch[bIdx]) {
          updatedList[origIdx] = batch[bIdx];
          fixedItems.push(batch[bIdx]);
        }
      });
      setResultsList([...updatedList]);
      await new Promise((r) => setTimeout(r, 650));
    }

    if (fixedItems.length > 0) {
      mergeToHistory(fixedItems);
      showNotification(`Đã khôi phục thành công ${fixedItems.length} từ!`, "success");
    } else {
      showNotification('Hệ thống dùng chung đang bận. Hãy bấm nút "Gemini riêng" góc trên phải để chạy bằng tài khoản cá nhân nhé!', "info");
    }

    setBulkProgress({ current: 0, total: 0, statusText: '' });
    setLoading(false);
  };

  // --- QUIZ LOGIC (THÁP KIẾN THỨC 3 TẦNG + LOẠI TRỪ ĐÁP ÁN SAI + THƯỞNG ĐỈNH THÁP) ---
  const handleQuizAnswer = (wordKey, quizIdx, option, correctAnswer, totalTiers = 3) => {
    const statusKey = `${wordKey}_${quizIdx}`;
    if (quizStatusMap[statusKey] === 'correct') return;

    setQuizSelectedMap((prev) => ({ ...prev, [statusKey]: option }));

    const selected = option.trim().toLowerCase();
    const correct = correctAnswer.trim().toLowerCase();

    if (selected === correct) {
      const nextStatusMap = { ...quizStatusMap, [statusKey]: 'correct' };
      setQuizStatusMap(nextStatusMap);

      const reward = quizIdx === 0 ? XP_REWARDS.QUIZ_EASY : quizIdx === 1 ? XP_REWARDS.QUIZ_MEDIUM : XP_REWARDS.QUIZ_HARD;
      const allConquered =
        totalTiers >= 3 &&
        Array.from({ length: totalTiers }, (_, i) => nextStatusMap[`${wordKey}_${i}`] === 'correct').every(Boolean);

      if (allConquered && !towerBonusClaimedMap[wordKey]) {
        setTowerBonusClaimedMap((prev) => ({ ...prev, [wordKey]: true }));
        addXP(reward + XP_REWARDS.TOWER_COMPLETE_BONUS);
        updateDailyStat((s) => ({ towersConquered: s.towersConquered + 1 }));
        showNotification(
          `Chinh phục trọn vẹn 3/3 tầng Tháp Kiến Thức! +${reward} XP (+${XP_REWARDS.TOWER_COMPLETE_BONUS} XP Bonus)`,
          'success'
        );
      } else {
        addXP(reward);
      }
    } else {
      setQuizStatusMap((prev) => ({ ...prev, [statusKey]: 'incorrect' }));
      setQuizWrongOptionsMap((prev) => {
        const existing = prev[statusKey] || [];
        if (existing.some((x) => x.trim().toLowerCase() === selected)) return prev;
        return { ...prev, [statusKey]: [...existing, option] };
      });
      recordMissedWord(wordKey);
      showNotification("Chưa chính xác — đã gạch bỏ phương án sai, xem gợi ý rồi chọn lại nhé!", "info");
    }
  };

  // --- SPEED REVIEW LOGIC ---
  const startSpeedReview = () => {
    const validHistory = history.filter((item) => item && !item.isError && item.word && item.vietnamese);
    if (validHistory.length < 4) {
      showNotification("Cần ít nhất 4 từ vựng trong kho để mở khóa Thử Thách Tốc Độ!", "info");
      return;
    }

    const pickedWords = shuffleArray(validHistory).slice(0, Math.min(8, validHistory.length));
    const questions = pickedWords.map((correctWord) => {
      const options = [correctWord.vietnamese];
      const others = shuffleArray(validHistory.filter((w) => w.vietnamese !== correctWord.vietnamese));
      for (const o of others) {
        if (options.length >= 4) break;
        if (!options.includes(o.vietnamese)) options.push(o.vietnamese);
      }
      while (options.length < 4) options.push(`Nghĩa khác ${options.length}`);
      return {
        word: correctWord.word,
        correct: correctWord.vietnamese,
        options: shuffleArray(options)
      };
    });

    setSpeedReviewData({
      questions,
      currentIndex: 0,
      score: 0,
      timeLeft: 30,
      isActive: true,
      isFinished: false
    });
    setSpeedReviewMode(true);
  };

  const handleSpeedAnswer = (selected) => {
    const currentQ = speedReviewData.questions[speedReviewData.currentIndex];
    if (!currentQ) return;
    const isCorrect = selected === currentQ.correct;
    const nextIdx = speedReviewData.currentIndex + 1;
    const finished = nextIdx >= speedReviewData.questions.length;

    setSpeedReviewData((prev) => ({
      ...prev,
      score: isCorrect ? prev.score + 1 : prev.score,
      currentIndex: nextIdx,
      isFinished: finished,
      isActive: !finished
    }));
  };

  // --- DERIVED VALUES ---
  const currentRank = getCurrentRank();
  const xpForCurrentLevel = (level - 1) * (level - 1) * 50;
  const xpForNextLevel = level * level * 50;
  const xpProgress = Math.min(((xp - xpForCurrentLevel) / Math.max(1, xpForNextLevel - xpForCurrentLevel)) * 100, 100);

  const activeResult = resultsList[activeResultIndex] || null;
  const failedCount = resultsList.filter((r) => r.isError).length;
  const validResultsCount = resultsList.filter((r) => r && !r.isError).length;
  const parsedPreviewCount = parseBulkWords(bulkInput).length;

  const decksByLevel = VOCAB_COM_CURRICULUM.filter((d) => d.level === selectedCourseLevel);
  const vocabGroups = [...new Set(decksByLevel.map((d) => d.group))];
  const decksInSelectedGroup =
    selectedVocabGroup === 'ALL'
      ? decksByLevel
      : decksByLevel.filter((d) => d.group === selectedVocabGroup);
  const activeVocabDeck =
    decksInSelectedGroup.find((d) => d.id === selectedDeckId) ||
    decksInSelectedGroup[0] ||
    decksByLevel[0] ||
    VOCAB_COM_CURRICULUM[0];
  const activeDeckSubjectTags = activeVocabDeck?.subjectWords ? Object.keys(activeVocabDeck.subjectWords) : [];
  const activeDeckFilteredWords =
    selectedSubjectTag !== 'ALL' && activeVocabDeck?.subjectWords?.[selectedSubjectTag]
      ? activeVocabDeck.subjectWords[selectedSubjectTag]
      : activeVocabDeck?.words || [];

  // SRS Counts & Filtered History
  const srsHardWords = history.filter((h) => wordMastery[h.word.toLowerCase()] === 'hard');
  const srsLearningWords = history.filter((h) => wordMastery[h.word.toLowerCase()] === 'learning');
  const srsMasteredWords = history.filter((h) => wordMastery[h.word.toLowerCase()] === 'mastered');
  const filteredHistory =
    historyFilter === 'hard'
      ? srsHardWords
      : historyFilter === 'learning'
        ? srsLearningWords
        : historyFilter === 'mastered'
          ? srsMasteredWords
          : history;
  const activeFlashcardDeck = flashcardOnlyHard && srsHardWords.length > 0 ? srsHardWords : history;

  // --- FLASHCARD FLIP & KEYBOARD SHORTCUTS (SPACE / ARROW LEFT / ARROW RIGHT) ---
  const handleFlipFlashcard = (word) => {
    const next = !isFlipped;
    setIsFlipped(next);
    if (next && word) {
      const key = word.toLowerCase();
      if (!flashcardReviewedWords.includes(key)) {
        setFlashcardReviewedWords((r) => (r.includes(key) ? r : [...r, key]));
        addXP(XP_REWARDS.FLASHCARD_REVIEW);
      }
    }
  };

  useEffect(() => {
    if (!showFlashcards || activeFlashcardDeck.length === 0) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowFlashcards(false);
      } else if (e.key === 'ArrowLeft') {
        setCurrentCardIndex((c) => Math.max(0, c - 1));
        setIsFlipped(false);
      } else if (e.key === 'ArrowRight') {
        setCurrentCardIndex((c) => Math.min(activeFlashcardDeck.length - 1, c + 1));
        setIsFlipped(false);
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        const safeI = Math.min(currentCardIndex, activeFlashcardDeck.length - 1);
        handleFlipFlashcard(activeFlashcardDeck[safeI]?.word);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showFlashcards, activeFlashcardDeck, currentCardIndex, flashcardReviewedWords]);

  // --- SUB-RENDERERS ---
  const renderProfileSection = () => (
    <>
      {/* PHIẾU BÁO CÁO & SAO LƯU NHANH */}
      <div className="bg-gradient-to-br from-[#004488] to-blue-800 text-white p-5 rounded-2xl shadow-md mb-6 font-sans">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h3 className="text-sm font-extrabold uppercase flex items-center text-amber-300">
            <Award className="w-4 h-4 mr-1.5" /> Báo Cáo & Sao Lưu Tiến Độ
          </h3>
          <span className="text-[10px] font-bold bg-white/15 px-2 py-0.5 rounded-full">Hôm nay</span>
        </div>
        <p className="text-xs text-blue-100 leading-relaxed mb-3.5">
          Xuất thẻ báo cáo nộp vào nhóm Zalo lớp cuối buổi hoặc tải file JSON để không mất XP & kho từ khi đổi máy.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="py-2 px-3 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-xs rounded-xl transition flex items-center justify-center shadow-sm"
          >
            <FileText className="w-3.5 h-3.5 mr-1.5" /> Phiếu báo cáo
          </button>
          <button
            type="button"
            onClick={handleExportBackupJson}
            className="py-2 px-3 bg-white/15 hover:bg-white/25 text-white font-bold text-xs rounded-xl transition flex items-center justify-center"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" /> Backup JSON
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-md border border-slate-100 relative overflow-hidden mb-6">
        <div className="absolute top-0 right-0 w-24 h-24 bg-amber-100 rounded-bl-full opacity-50"></div>
        <div className="relative z-10">
          <div className="flex items-center mb-4">
            <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mr-4 border-2 border-[#004488]">
              <span className="text-2xl font-bold text-[#004488] font-sans">{level}</span>
            </div>
            <div>
              <p className="text-xs text-slate-500 font-bold uppercase tracking-wider font-sans">Cấp Độ</p>
              <h3 className="text-xl font-bold text-[#004488]">{currentRank.title}</h3>
            </div>
          </div>
          <div className="mb-2 flex justify-between text-xs font-bold text-slate-500 font-sans">
            <span>{xp.toLocaleString()} XP</span>
            <span>Next Lvl: {xpForNextLevel.toLocaleString()} XP</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-3 mb-4">
            <div
              className="bg-gradient-to-r from-[#004488] to-blue-500 h-3 rounded-full transition-all duration-700"
              style={{ width: `${xpProgress}%` }}
            ></div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 font-sans">
            <p className="text-xs text-slate-400 font-bold uppercase mb-2">Hoạt động tuần này</p>
            <div className="flex justify-between">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((day, idx) => (
                <div key={day} className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition ${
                      weeklyActivity[idx] ? 'bg-emerald-500 text-white shadow-sm' : 'bg-slate-100 text-slate-300'
                    }`}
                  >
                    {weeklyActivity[idx] ? <Check className="w-4 h-4" /> : '•'}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1">{day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-2 justify-center mt-4">
            {[5, 10, 20].map((badgeLvl) => (
              <button
                key={badgeLvl}
                onClick={() => setShowBadgeDetails(badgeLvl)}
                title={`Huy hiệu Level ${badgeLvl}`}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition hover:scale-110 ${
                  level >= badgeLvl
                    ? 'bg-amber-100 text-amber-600 border border-amber-300'
                    : 'bg-slate-100 text-slate-300'
                }`}
              >
                {badgeLvl === 5 ? <Medal className="w-5 h-5" /> : badgeLvl === 10 ? <Star className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Progress */}
      <div className="bg-white p-5 rounded-2xl shadow-md border-t-4 border-emerald-500 mb-6 font-sans">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold text-slate-700 text-sm uppercase flex items-center">
            <Target className="w-4 h-4 mr-1.5 text-emerald-600" /> Mục tiêu ngày
          </h3>
          <span className="text-xs font-bold text-slate-500">{wordsToday}/{DAILY_GOAL} từ</span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-3 mb-2">
          <div
            className="bg-emerald-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${Math.min((wordsToday / DAILY_GOAL) * 100, 100)}%` }}
          ></div>
        </div>
        {wordsToday >= DAILY_GOAL && (
          <div className="text-center bg-emerald-50 text-emerald-700 p-2 rounded-lg font-bold text-xs mt-2">
            Xuất sắc! Bạn đã hoàn thành mục tiêu ngày hôm nay (+{XP_REWARDS.DAILY_GOAL_MET} XP)
          </div>
        )}
      </div>

      {/* Leaderboard */}
      <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-100 mb-6 font-sans">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-[#004488] text-sm uppercase flex items-center">
            <Trophy className="w-4 h-4 mr-1.5 text-amber-500" /> Bảng Phong Thần
          </h3>
          <span className="text-[11px] text-slate-400 font-bold bg-slate-100 px-2 py-0.5 rounded-full">Tuần này</span>
        </div>
        <div className="space-y-2">
          {getLeaderboard().map((u, idx) => (
            <div
              key={u.id}
              className={`flex items-center justify-between p-2.5 rounded-xl ${
                u.isUser ? 'bg-blue-50 border border-blue-200' : 'bg-slate-50'
              }`}
            >
              <div className="flex items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs mr-2.5 border ${
                    idx === 0
                      ? 'bg-yellow-100 text-yellow-700 border-yellow-300'
                      : idx === 1
                        ? 'bg-slate-200 text-slate-700 border-slate-300'
                        : idx === 2
                          ? 'bg-orange-100 text-orange-700 border-orange-300'
                          : 'bg-white text-slate-500 border-slate-200'
                  }`}
                >
                  {idx + 1}
                </div>
                <span className={`text-sm font-bold ${u.isUser ? 'text-[#004488]' : 'text-slate-700'}`}>
                  {u.name} {u.isUser && "(Bạn)"}
                </span>
              </div>
              <span className="font-bold text-slate-500 text-xs">{u.xp.toLocaleString()} XP</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );

  const renderSearchSection = () => (
    <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-100 mb-6">
      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl mb-4 font-sans">
        <button
          type="button"
          onClick={() => setSearchMode('single')}
          className={`py-2 px-2 rounded-lg text-[11px] font-bold uppercase flex items-center justify-center transition ${
            searchMode === 'single'
              ? 'bg-[#004488] text-amber-300 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Search className="w-3.5 h-3.5 mr-1" /> Tra 1 từ
        </button>
        <button
          type="button"
          onClick={() => setSearchMode('bulk')}
          className={`py-2 px-2 rounded-lg text-[11px] font-bold uppercase flex items-center justify-center transition ${
            searchMode === 'bulk'
              ? 'bg-[#004488] text-amber-300 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <List className="w-3.5 h-3.5 mr-1" /> Bulk
        </button>
        <button
          type="button"
          onClick={() => setSearchMode('vocabcom')}
          className={`py-2 px-2 rounded-lg text-[11px] font-bold uppercase flex items-center justify-center transition ${
            searchMode === 'vocabcom'
              ? 'bg-[#004488] text-amber-300 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5 mr-1" /> Lộ trình
        </button>
      </div>

      {/* SINGLE SEARCH */}
      {searchMode === 'single' && (
        <form onSubmit={handleSingleSearch} className="space-y-3 font-sans">
          <input
            type="text"
            value={inputWord}
            onChange={(e) => setInputWord(e.target.value)}
            placeholder="Nhập từ SAT cần phân tích (vd: cavalier)..."
            className="w-full px-4 py-3 text-base border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none transition font-medium"
          />
          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 px-5 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-sm uppercase rounded-xl shadow-[0_4px_0_rgb(180,83,9)] active:translate-y-[2px] transition flex justify-center items-center ${
              loading ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          >
            {loading ? (
              <RefreshCw className="animate-spin w-5 h-5 mr-2" />
            ) : (
              <Sparkles className="w-5 h-5 mr-2" />
            )}
            {loading ? 'AI Đang Phân Tích...' : 'Phân Tích AI (+15 XP)'}
          </button>

          {/* Ô mở nhanh Mã bài tập thầy giao (vd: B-03, C-05) */}
          <div className="pt-2.5 border-t border-slate-100">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={quickCodeInput}
                onChange={(e) => setQuickCodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyAssignmentLink(quickCodeInput);
                  }
                }}
                placeholder="Nhập mã buổi thầy giao (vd: B-03, C-05)..."
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:border-[#004488] outline-none"
              />
              <button
                type="button"
                onClick={() => handleApplyAssignmentLink(quickCodeInput)}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#004488] text-[11px] font-extrabold rounded-lg transition flex-shrink-0"
              >
                Vào bài
              </button>
            </div>
          </div>
        </form>
      )}

      {/* BULK SEARCH */}
      {searchMode === 'bulk' && (
        <form onSubmit={handleBulkSearch} className="space-y-3 font-sans">
          <div className="relative">
            <textarea
              rows={6}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              placeholder={"Dán danh sách từ vựng (mỗi dòng 1 từ, hoặc copy thẳng từ Vocabulary.com / Google Sheet):\nsmug\ncavalier\nirreverent\nflippant\nvexed"}
              className="w-full px-3.5 py-3 text-sm border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none transition font-medium resize-y pr-8"
            />
            {bulkInput && (
              <button
                type="button"
                onClick={() => setBulkInput('')}
                title="Xóa danh sách"
                className="absolute top-2.5 right-2.5 p-1 text-slate-400 hover:text-rose-500 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex justify-between items-center text-xs text-slate-500">
            <span>Tự động lọc sạch số thứ tự & ký tự lạ</span>
            <span className="font-bold text-[#004488]">Nhận diện: {parsedPreviewCount} từ</span>
          </div>

          {!loading ? (
            <div className="space-y-2">
              <button
                type="submit"
                className="w-full py-3 px-5 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-sm uppercase rounded-xl shadow-[0_4px_0_rgb(180,83,9)] active:translate-y-[2px] transition flex justify-center items-center"
              >
                <Sparkles className="w-5 h-5 mr-2" /> Phân Tích Ngay ({Math.min(parsedPreviewCount, 50)} từ)
              </button>
              {parsedPreviewCount > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenAssignmentLink({
                        words: parseBulkWords(bulkInput),
                        title: `Bài giao (${Math.min(parsedPreviewCount, 50)} từ)`
                      })
                    }
                    className="py-2 px-3 bg-blue-50 hover:bg-blue-100 text-[#004488] font-bold text-[11px] rounded-xl transition flex items-center justify-center"
                  >
                    <LinkIcon className="w-3.5 h-3.5 mr-1.5" /> Copy Link giao bài
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateReadingPassage(parseBulkWords(bulkInput), 'Danh sách Bulk Search')}
                    className="py-2 px-3 bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold text-[11px] rounded-xl transition flex items-center justify-center"
                  >
                    <BookOpen className="w-3.5 h-3.5 mr-1.5" /> Đoạn đọc AI
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => { abortBulkRef.current = true; }}
              className="w-full py-3 px-5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm uppercase rounded-xl transition flex justify-center items-center"
            >
              <Square className="w-4 h-4 mr-2 fill-current" /> Dừng phân tích ({bulkProgress.current}/{bulkProgress.total})
            </button>
          )}
        </form>
      )}

      {/* CURRICULUM & VOCABULARY.COM / GOOGLE SHEET */}
      {searchMode === 'vocabcom' && (
        <div className="space-y-4 font-sans">
          {/* Chọn 4 khóa học ghi rõ Level Core / Level B / Level C / Level D */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide">
                Chọn khóa học (80 buổi chuẩn SAT)
              </p>
              <button
                type="button"
                onClick={() => {
                  setCurriculumModalFilter(selectedCourseLevel === 'SHEET' ? 'ALL' : selectedCourseLevel);
                  setShowCurriculumModal(true);
                }}
                className="text-[10px] font-bold text-[#004488] hover:underline bg-blue-50 px-2 py-0.5 rounded-full"
              >
                Bảng 80 buổi
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {['CORE', 'B', 'C', 'D'].map((lvlKey) => {
                const meta = COURSE_LEVEL_META[lvlKey];
                const isSelected = selectedCourseLevel === lvlKey;
                return (
                  <button
                    key={lvlKey}
                    type="button"
                    onClick={() => {
                      setSelectedCourseLevel(lvlKey);
                      setSelectedSubjectTag('ALL');
                      setSelectedVocabGroup('ALL');
                      const firstDeck = VOCAB_COM_CURRICULUM.find((d) => d.level === lvlKey);
                      if (firstDeck) setSelectedDeckId(firstDeck.id);
                    }}
                    className={`p-2.5 rounded-xl border-2 text-left transition ${
                      isSelected ? meta.activeCardClass : meta.idleCardClass
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wide">{meta.name}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        20 buổi
                      </span>
                    </div>
                    <p className={`text-[10px] mt-0.5 line-clamp-1 ${isSelected ? meta.accentText : 'text-slate-500'}`}>
                      {meta.subtitle.replace(' (20 buổi)', '')}
                    </p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCourseLevel('SHEET');
                setSelectedSubjectTag('ALL');
              }}
              className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center transition ${
                selectedCourseLevel === 'SHEET'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
              Đồng bộ Google Sheet & Import Link Vocabulary.com
            </button>
          </div>

          {selectedCourseLevel !== 'SHEET' && (() => {
            const activeMeta = COURSE_LEVEL_META[selectedCourseLevel] || COURSE_LEVEL_META.CORE;
            return (
              <>
                <div className={`rounded-xl p-3 bg-gradient-to-r ${activeMeta.bannerClass} text-white shadow-sm`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider flex items-center">
                      <GraduationCap className="w-4 h-4 mr-1.5 text-amber-300" />
                      {activeMeta.name} — {activeMeta.subtitle}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/90 mt-1 leading-snug">{activeMeta.desc}</p>
                </div>

                <div>
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVocabGroup('ALL');
                        setSelectedSubjectTag('ALL');
                        if (decksByLevel[0]) setSelectedDeckId(decksByLevel[0].id);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        selectedVocabGroup === 'ALL'
                          ? 'bg-[#004488] text-amber-300 shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      Tất cả (20)
                    </button>
                    {vocabGroups.map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => {
                          setSelectedVocabGroup(grp);
                          setSelectedSubjectTag('ALL');
                          const firstInGroup = decksByLevel.find((d) => d.group === grp);
                          if (firstInGroup) setSelectedDeckId(firstInGroup.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          selectedVocabGroup === grp
                            ? 'bg-[#004488] text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {grp}
                      </button>
                    ))}
                  </div>

                  <select
                    value={activeVocabDeck.id}
                    onChange={(e) => {
                      setSelectedDeckId(e.target.value);
                      setSelectedSubjectTag('ALL');
                    }}
                    className="w-full p-2.5 text-xs font-bold text-[#004488] bg-blue-50/70 border border-blue-200 rounded-xl outline-none focus:border-[#004488]"
                  >
                    {decksInSelectedGroup.map((deck) => (
                      <option key={deck.id} value={deck.id}>
                        [{activeMeta.name}] {deck.badge} | {deck.title}{' '}
                        {deck.words.length > 0
                          ? `(${deck.words.length} từ)`
                          : deck.sessionType === 'custom_submission'
                            ? '(Tự lọc đề)'
                            : '(Tổng ôn)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2.5">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md">
                      Sub-list khớp: {activeVocabDeck.subListsMatched}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      <strong className="text-[#004488]">Ghi chú BTVN:</strong> {activeVocabDeck.homeworkNote}
                    </p>
                  </div>

                  {/* Bộ lọc subject_tag cho các buổi chuyên ngành Level C (Vocab 13-16) */}
                  {activeDeckSubjectTags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      <span className="text-[10px] font-bold text-slate-500 uppercase mr-1">Lọc môn:</span>
                      <button
                        type="button"
                        onClick={() => setSelectedSubjectTag('ALL')}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                          selectedSubjectTag === 'ALL'
                            ? 'bg-[#004488] text-amber-300'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Tất cả ({activeVocabDeck.words.length})
                      </button>
                      {activeDeckSubjectTags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedSubjectTag(tag)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                            selectedSubjectTag === tag
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {tag} ({activeVocabDeck.subjectWords[tag].length})
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Cảnh báo các URL chuyên ngành chưa nằm trong search index */}
                  {activeVocabDeck.missingSources?.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-[10px] text-amber-900 space-y-1">
                      <p className="font-bold flex items-center">
                        <AlertTriangle className="w-3.5 h-3.5 mr-1 text-amber-600 flex-shrink-0" />
                        Nguồn cần mở trực tiếp để copy thêm (chưa mở index tự động):
                      </p>
                      {activeVocabDeck.missingSources.map((src) => (
                        <div key={src.url} className="flex items-center justify-between gap-2">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#004488] font-semibold hover:underline truncate"
                          >
                            • [{src.tag}] {src.label} ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => handleImportVocabComUrl(null, src.url)}
                            className="px-2 py-0.5 bg-amber-200 hover:bg-amber-300 text-[#004488] rounded font-bold flex-shrink-0"
                          >
                            Thử lấy AI
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeDeckFilteredWords.length > 0 && (
                    <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pr-1">
                      {activeDeckFilteredWords.map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => handleSingleSearch(null, w)}
                          title={
                            activeVocabDeck.wordTags?.[w]
                              ? `Môn: ${activeVocabDeck.wordTags[w].join(', ')} • Nhấn để tra riêng`
                              : 'Nhấn để tra riêng từ này'
                          }
                          className="px-2 py-0.5 bg-white border border-slate-200 hover:border-[#004488] hover:text-[#004488] rounded text-[11px] font-medium text-slate-700 transition"
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Nút hành động theo loại buổi: Custom Submission / Review / Archaic Hybrid / Standard */}
                  {activeVocabDeck.sessionType === 'custom_submission' ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={4}
                        value={customSessionInput}
                        onChange={(e) => setCustomSessionInput(e.target.value)}
                        placeholder="Dán tối thiểu 20 từ vựng mới bạn tự lọc từ đề SAT được giao vào đây (mỗi dòng 1 từ)..."
                        className="w-full p-2.5 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#004488] outline-none"
                      />
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          const words = parseBulkWords(customSessionInput);
                          if (words.length === 0) {
                            showNotification("Hãy dán ít nhất 1 từ vựng bạn lọc từ đề vào ô phía trên!", "info");
                            return;
                          }
                          handleLoadDeckToBulk(words, `${activeVocabDeck.badge} (Tự lọc đề)`, true, 'hard_sat');
                        }}
                        className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-xs uppercase rounded-xl shadow-[0_3px_0_rgb(180,83,9)] active:translate-y-[2px] transition flex items-center justify-center"
                      >
                        <Sparkles className="w-4 h-4 mr-1.5" /> Phân tích từ tự lọc ({parseBulkWords(customSessionInput).length} từ)
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleStartReviewDeck(activeVocabDeck)}
                        className="w-full py-2 px-3 bg-[#004488] hover:bg-blue-800 text-white font-bold text-[11px] rounded-xl transition flex items-center justify-center"
                      >
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Ôn ngẫu nhiên 25 từ từ Level C (Vocab 1–16)
                      </button>
                    </div>
                  ) : activeVocabDeck.sessionType === 'review' ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleStartReviewDeck(activeVocabDeck)}
                      className="w-full py-2.5 px-4 bg-[#004488] hover:bg-blue-800 text-amber-300 font-bold text-xs uppercase rounded-xl transition flex items-center justify-center shadow-sm"
                    >
                      <RefreshCw className="w-4 h-4 mr-1.5" />
                      Tổng hợp {activeVocabDeck.reviewConfig?.count || 25} từ hay sai / ngẫu nhiên
                    </button>
                  ) : activeVocabDeck.sessionType === 'hybrid' && activeVocabDeck.category === 'archaic' ? (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={handleLoadArchaicPresets}
                        className="w-full py-2.5 px-3 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-xs uppercase rounded-xl shadow-[0_3px_0_rgb(180,83,9)] active:translate-y-[2px] transition flex items-center justify-center"
                      >
                        <Sparkles className="w-4 h-4 mr-1.5" /> Học ngay 22 từ Archaic English (Tức thì)
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleStartReviewDeck(activeVocabDeck)}
                        className="w-full py-2 px-3 bg-[#004488] hover:bg-blue-800 text-white font-bold text-[11px] rounded-xl transition flex items-center justify-center"
                      >
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Tổng hợp 25 từ ôn tập Grade 11 (V13–V18)
                      </button>
                    </div>
                  ) : activeDeckFilteredWords.length > 25 ? (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[10px] font-bold text-slate-500 uppercase">
                        Chia cụm 25 từ/lần ({selectedSubjectTag === 'ALL' ? 'Toàn buổi' : `Môn ${selectedSubjectTag}`}):
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                        {Array.from({ length: Math.ceil(activeDeckFilteredWords.length / 25) }).map((_, chunkIdx) => {
                          const start = chunkIdx * 25;
                          const end = Math.min(start + 25, activeDeckFilteredWords.length);
                          const slice = activeDeckFilteredWords.slice(start, end);
                          return (
                            <button
                              key={chunkIdx}
                              type="button"
                              disabled={loading}
                              onClick={() =>
                                handleLoadDeckToBulk(
                                  slice,
                                  `${activeVocabDeck.badge}${selectedSubjectTag !== 'ALL' ? ` [${selectedSubjectTag}]` : ''} (${start + 1}–${end})`,
                                  true,
                                  activeVocabDeck.category
                                )
                              }
                              className={`py-2 px-2 font-bold text-[11px] rounded-lg transition ${
                                chunkIdx % 2 === 0
                                  ? 'bg-amber-400 hover:bg-amber-300 text-[#004488]'
                                  : 'bg-[#004488] hover:bg-blue-800 text-white'
                              }`}
                            >
                              Phần {chunkIdx + 1} ({start + 1}–{end})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() =>
                        handleLoadDeckToBulk(
                          activeDeckFilteredWords,
                          `${activeVocabDeck.badge}${selectedSubjectTag !== 'ALL' ? ` [${selectedSubjectTag}]` : ''}`,
                          true,
                          activeVocabDeck.category
                        )
                      }
                      className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-[#004488] font-bold text-xs uppercase rounded-xl shadow-[0_3px_0_rgb(180,83,9)] active:translate-y-[2px] transition flex items-center justify-center"
                    >
                      <Sparkles className="w-4 h-4 mr-1.5" /> Phân tích {activeVocabDeck.badge} ({activeDeckFilteredWords.length} từ)
                    </button>
                  )}

                  {/* Công cụ giáo viên & thực chiến cho buổi học hiện tại */}
                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenAssignmentLink({
                          deckId: activeVocabDeck.id,
                          title: `${activeMeta.name} — ${activeVocabDeck.badge}: ${activeVocabDeck.title}`,
                          homeworkNote: activeVocabDeck.homeworkNote
                        })
                      }
                      className="py-1.5 px-2.5 bg-white hover:bg-blue-50 text-[#004488] border border-blue-200 rounded-lg text-[11px] font-bold transition flex items-center justify-center"
                    >
                      <LinkIcon className="w-3.5 h-3.5 mr-1" /> Giao buổi ({getDeckShortCode(activeVocabDeck)})
                    </button>
                    <button
                      type="button"
                      disabled={activeDeckFilteredWords.length < 4}
                      onClick={() =>
                        handleGenerateReadingPassage(
                          activeDeckFilteredWords,
                          `${activeMeta.name} — ${activeVocabDeck.badge}`
                        )
                      }
                      className="py-1.5 px-2.5 bg-purple-50 hover:bg-purple-100 disabled:opacity-40 text-purple-800 border border-purple-200 rounded-lg text-[11px] font-bold transition flex items-center justify-center"
                    >
                      <BookOpen className="w-3.5 h-3.5 mr-1" /> Đoạn đọc AI
                    </button>
                  </div>
                </div>
              </>
            );
          })()}

          {selectedCourseLevel === 'SHEET' && (
            <div className="space-y-4">
              <form onSubmit={handleSyncGoogleSheet} className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-2.5">
                <p className="text-[11px] font-extrabold text-emerald-800 uppercase flex items-center">
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" /> Đồng bộ trực tiếp Google Sheet
                </p>
                <input
                  type="url"
                  value={sheetUrl}
                  onChange={(e) => setSheetUrl(e.target.value)}
                  placeholder="Dán link Google Sheets công khai..."
                  className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-emerald-200 rounded-lg outline-none focus:border-emerald-600"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={sheetTabName}
                    onChange={(e) => setSheetTabName(e.target.value)}
                    placeholder="Tên Tab (vd: Từ vựng đã thi, Biology...)"
                    className="flex-1 px-2.5 py-1.5 text-[11px] bg-white border border-emerald-200 rounded-lg outline-none focus:border-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={syncingSheet}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg transition flex items-center flex-shrink-0 disabled:opacity-60"
                  >
                    {syncingSheet ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Đọc Tab'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {SHEET_QUICK_TABS.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => handleSyncGoogleSheet(null, tab)}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition ${
                        sheetTabName === tab
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {sheetLinksFound.length > 0 && (
                  <div className="bg-white rounded-lg p-2 border border-emerald-200 space-y-1 max-h-28 overflow-y-auto">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Link Vocabulary.com trong Tab:</p>
                    {sheetLinksFound.map((lnk, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleImportVocabComUrl(null, lnk)}
                        className="w-full text-left text-[11px] text-[#004488] hover:underline truncate block"
                      >
                        → {lnk}
                      </button>
                    ))}
                  </div>
                )}
              </form>

              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                <p className="text-[11px] font-extrabold text-[#004488] uppercase">
                  Phần 4: Level D — Nâng cao (1500–1600)
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {LEVEL_D_QUICK_LINKS.map((item) => (
                    <div
                      key={item.url}
                      className="flex items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-200"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#004488] truncate">{item.title}</p>
                        <p className="text-[10px] text-slate-500">{item.note}</p>
                      </div>
                      <button
                        type="button"
                        disabled={importingUrl}
                        onClick={() => handleImportVocabComUrl(null, item.url)}
                        className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-[#004488] text-[10px] font-extrabold rounded-md flex-shrink-0 transition disabled:opacity-50"
                      >
                        Import
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Import link Vocabulary.com bất kỳ */}
          <form onSubmit={handleImportVocabComUrl} className="pt-3 border-t border-slate-100 space-y-2">
            <label className="text-[11px] font-bold text-slate-500 uppercase flex items-center">
              <Globe className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Import từ Link Vocabulary.com bất kỳ
            </label>
            <div className="flex gap-1.5">
              <input
                type="url"
                value={vocabComUrl}
                onChange={(e) => setVocabComUrl(e.target.value)}
                placeholder="https://www.vocabulary.com/lists/..."
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:border-[#004488] outline-none"
              />
              <button
                type="submit"
                disabled={importingUrl}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition flex items-center flex-shrink-0 disabled:opacity-60"
              >
                {importingUrl ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : 'Lấy từ'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  const renderHistorySection = () => (
    <div className="bg-white p-5 rounded-2xl shadow-md border border-slate-100 mb-6 font-sans">
      <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
        <h3 className="text-xs font-bold text-slate-500 uppercase flex items-center">
          <History className="w-4 h-4 mr-1.5 text-[#004488]" /> Kho từ đã học ({history.length})
        </h3>
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => handleGenerateReadingPassage(filteredHistory.map((h) => h.word), 'Kho từ đã học')}
            className="px-2 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition flex items-center text-[11px] font-bold"
            title="AI sinh đoạn đọc Digital SAT (~120 từ) từ kho từ"
          >
            <BookOpen className="w-3.5 h-3.5 mr-1" /> Đoạn đọc
          </button>
          <button
            onClick={() => startDictationPractice(filteredHistory, 'Nghe & Gõ từ Kho từ')}
            className="px-2 py-1.5 bg-sky-50 text-sky-700 rounded-lg hover:bg-sky-100 transition flex items-center text-[11px] font-bold"
            title="Luyện nghe phát âm & gõ chính tả"
          >
            <Headphones className="w-3.5 h-3.5 mr-1" /> Nghe-Gõ
          </button>
          <button
            onClick={() => startMiniTest(filteredHistory.slice(0, 15))}
            className="px-2 py-1.5 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition flex items-center text-[11px] font-bold"
            title="Mini-Test từ kho đã học"
          >
            <ClipboardCheck className="w-3.5 h-3.5 mr-1" /> Test
          </button>
          <button
            onClick={startSpeedReview}
            className="px-2 py-1.5 bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-100 transition flex items-center text-[11px] font-bold"
            title="Thử thách tốc độ 30s"
          >
            <Timer className="w-3.5 h-3.5 mr-1" /> Tốc độ
          </button>
          <button
            onClick={() => {
              if (history.length === 0) {
                showNotification("Hãy tra ít nhất 1 từ trước khi mở Flashcard!", "info");
                return;
              }
              setFlashcardOnlyHard(historyFilter === 'hard' && srsHardWords.length > 0);
              setCurrentCardIndex(0);
              setIsFlipped(false);
              setShowFlashcards(true);
            }}
            className="px-2 py-1.5 bg-blue-50 text-[#004488] rounded-lg hover:bg-blue-100 transition flex items-center text-[11px] font-bold"
            title="Ôn tập Flashcard"
          >
            <Layers className="w-3.5 h-3.5 mr-1" /> Thẻ
          </button>
          <button
            onClick={() => openExportHub(filteredHistory, 'Kho từ đã học')}
            className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition flex items-center text-[11px] font-bold shadow-sm"
            title="Xuất Excel (.xlsx), Quizlet/Anki & Phiếu in PDF"
          >
            <Printer className="w-3.5 h-3.5 mr-1" /> Xuất / In
          </button>
        </div>
      </div>

      {/* Bộ lọc SRS: Tất cả / Hay quên / Đang nhớ / Đã thuộc */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3 pb-2.5 border-b border-slate-100">
        <Filter className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
        {[
          { id: 'all', label: `Tất cả (${history.length})`, active: 'bg-[#004488] text-white' },
          { id: 'hard', label: `Hay quên (${srsHardWords.length})`, active: 'bg-rose-600 text-white' },
          { id: 'learning', label: `Đang nhớ (${srsLearningWords.length})`, active: 'bg-amber-500 text-white' },
          { id: 'mastered', label: `Đã thuộc (${srsMasteredWords.length})`, active: 'bg-emerald-600 text-white' }
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setHistoryFilter(f.id)}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
              historyFilter === f.id ? f.active : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Nút ôn nhanh từ Hay quên */}
      {srsHardWords.length > 0 && (
        <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-rose-800">
            Có {srsHardWords.length} từ đang gắn nhãn "Hay quên"
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFlashcardOnlyHard(true);
                setCurrentCardIndex(0);
                setIsFlipped(false);
                setShowFlashcards(true);
              }}
              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded-lg transition"
            >
              Ôn Flashcard
            </button>
            <button
              type="button"
              onClick={() => startDictationPractice(srsHardWords, 'Ôn Nghe-Gõ từ Hay quên')}
              className="px-2.5 py-1 bg-white hover:bg-rose-100 text-rose-700 border border-rose-300 text-[10px] font-bold rounded-lg transition"
            >
              Nghe-Gõ
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto pr-1">
        {filteredHistory.length > 0 ? (
          filteredHistory.map((item, idx) => {
            const srs = wordMastery[item.word.toLowerCase()];
            const dotClass = srs && SRS_LEVELS[srs] ? SRS_LEVELS[srs].dotClass : '';
            return (
              <button
                key={`${item.word}_${idx}`}
                onClick={() => handleSingleSearch(null, item.word)}
                className="px-3 py-1 bg-slate-100 hover:bg-[#004488] hover:text-white text-slate-700 rounded-full text-xs font-semibold transition inline-flex items-center gap-1.5"
              >
                {dotClass && <span className={`w-2 h-2 rounded-full ${dotClass}`}></span>}
                {item.word}
              </button>
            );
          })
        ) : (
          <p className="text-xs text-slate-400 italic py-2">
            {history.length === 0
              ? 'Chưa có lịch sử. Hãy tra từ hoặc chọn 1 buổi học trong mục Lộ trình!'
              : 'Chưa có từ nào trong nhóm trạng thái này. Hãy gắn nhãn SRS ngay trên thẻ từ!'}
          </p>
        )}
      </div>
    </div>
  );

  const renderResultSection = () => (
    <div ref={resultRef}>
      {/* BULK PROGRESS BANNER */}
      {loading && bulkProgress.total > 0 && (
        <div className="bg-white rounded-2xl shadow-md border border-blue-200 p-4 mb-5 font-sans">
          <div className="flex justify-between items-center text-xs font-bold text-[#004488] mb-2">
            <span className="flex items-center">
              <RefreshCw className="w-4 h-4 mr-2 animate-spin text-amber-500" />
              {bulkProgress.statusText || 'Đang phân tích danh sách...'}
            </span>
            <span>{bulkProgress.current}/{bulkProgress.total} từ</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-gradient-to-r from-[#004488] to-amber-400 h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${Math.min((bulkProgress.current / Math.max(1, bulkProgress.total)) * 100, 100)}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* EMPTY HOME STATE */}
      {!activeResult && !loading && (
        <div className="flex flex-col items-center justify-center py-4 lg:py-8 space-y-6">
          {/* LỘ TRÌNH 4 KHÓA HỌC NỔI BẬT (LEVEL CORE • LEVEL B • LEVEL C • LEVEL D) */}
          <div className="w-full bg-white p-5 md:p-6 rounded-2xl shadow-md border border-slate-200/80 font-sans">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
              <div>
                <h2 className="text-base md:text-lg font-extrabold text-[#004488] uppercase flex items-center">
                  <GraduationCap className="w-5 h-5 mr-2 text-amber-500" />
                  Lộ Trình Từ Vựng Digital SAT (4 Khóa • 80 Buổi)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chọn đúng khóa học của bạn để mở ngay danh sách từ theo từng buổi học
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCurriculumModalFilter('ALL');
                  setShowCurriculumModal(true);
                }}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#004488] text-xs font-bold rounded-lg transition"
              >
                Xem toàn bộ 80 buổi
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {['CORE', 'B', 'C', 'D'].map((lvlKey) => {
                const meta = COURSE_LEVEL_META[lvlKey];
                return (
                  <button
                    key={lvlKey}
                    type="button"
                    onClick={() => {
                      setSearchMode('vocabcom');
                      setSelectedCourseLevel(lvlKey);
                      setSelectedVocabGroup('ALL');
                      setSelectedSubjectTag('ALL');
                      const firstDeck = VOCAB_COM_CURRICULUM.find((d) => d.level === lvlKey);
                      if (firstDeck) setSelectedDeckId(firstDeck.id);
                      if (window.innerWidth < 1024) {
                        topRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    className={`group p-4 rounded-xl border-2 text-left transition-all hover:shadow-md ${meta.idleCardClass}`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase border ${meta.badgeClass}`}>
                        {meta.name}
                      </span>
                      <span className="text-[11px] font-bold text-slate-400 group-hover:text-[#004488] flex items-center">
                        Mở khóa học <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-800">{meta.subtitle}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{meta.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full max-w-2xl text-center px-4">
            <Quote className="w-8 h-8 text-amber-300 mx-auto mb-1.5 opacity-60" />
            <p className="text-lg md:text-xl font-serif text-slate-600 italic">"{dailyQuote.text}"</p>
            <p className="text-xs font-bold text-[#004488] mt-1.5 uppercase tracking-widest font-sans">— {dailyQuote.author}</p>
          </div>

          {reviewSuggestion && (
            <div
              className="w-full max-w-md bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100 flex items-center justify-between cursor-pointer hover:shadow-md transition"
              onClick={() => handleSingleSearch(null, reviewSuggestion.word)}
            >
              <div className="flex items-center">
                <div className="bg-white p-2 rounded-full mr-3 shadow-sm">
                  <RefreshCw className="w-5 h-5 text-[#004488]" />
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 uppercase font-bold font-sans">Góc ôn tập nhanh</p>
                  <p className="font-bold text-[#004488] text-lg">"{reviewSuggestion.word}"</p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-blue-400" />
            </div>
          )}

          <div
            className="w-full max-w-md bg-white p-6 rounded-2xl shadow-lg border-t-4 border-amber-400 transform transition hover:scale-[1.02] cursor-pointer"
            onClick={() => handleSingleSearch(null, dailyWord)}
          >
            <div className="flex justify-between items-center mb-3 font-sans">
              <h3 className="font-bold text-sm text-[#004488] uppercase flex items-center">
                <Calendar className="w-4 h-4 mr-1.5 text-amber-500" /> Từ SAT hôm nay
              </h3>
              <span className="text-xs font-bold bg-amber-100 text-amber-700 px-2.5 py-0.5 rounded-full">
                {new Date().toLocaleDateString('vi-VN')}
              </span>
            </div>
            <div className="text-center py-3">
              <p className="text-4xl font-bold text-[#004488] mb-1">{dailyWord}</p>
              <span className="text-xs text-slate-400 italic font-sans">Nhấn để học & làm Quiz chuẩn SAT</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2 max-w-lg font-sans">
            {["Serendipity", "Ephemeral", "Pragmatic", "Alacrity", "Cavalier"].map((w) => (
              w !== dailyWord && (
                <button
                  key={w}
                  onClick={() => handleSingleSearch(null, w)}
                  className="px-3.5 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-full text-xs font-semibold hover:border-[#004488] hover:text-[#004488] transition"
                >
                  {w}
                </button>
              )
            ))}
          </div>
        </div>
      )}

      {/* SINGLE LOADING SKELETON */}
      {loading && !activeResult && (
        <div className="space-y-5">
          <div className="h-44 bg-slate-200 animate-pulse rounded-2xl w-full"></div>
          <div className="h-56 bg-slate-200 animate-pulse rounded-2xl w-full"></div>
          <div className="text-center text-slate-400 text-sm font-sans">
            AI đang phân tích sắc thái, bẫy SAT và tạo Quiz chuẩn Thủ Khoa...
          </div>
        </div>
      )}

      {/* BULK RESULTS CONTROL BAR (Không che phủ thẻ từ) */}
      {resultsList.length > 1 && (
        <div className="bg-white rounded-2xl shadow-md border border-slate-200 p-4 mb-5 space-y-3 font-sans">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-500" />
              <span className="text-sm font-bold text-slate-700">
                Đã phân tích <span className="text-[#004488]">{resultsList.length} từ</span>
                {failedCount > 0 && <span className="text-rose-600 ml-1">({failedCount} lỗi)</span>}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {validResultsCount >= 4 && (
                <button
                  onClick={() =>
                    handleGenerateReadingPassage(
                      resultsList.filter((r) => !r.isError).map((r) => r.word),
                      `Nhóm ${validResultsCount} từ vừa phân tích`
                    )
                  }
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition flex items-center shadow-sm"
                  title="AI ghép 5–6 từ vào đoạn đọc Digital SAT ~120 từ kèm 3 câu hỏi"
                >
                  <BookOpen className="w-3.5 h-3.5 mr-1.5" /> Đoạn đọc AI
                </button>
              )}
              {validResultsCount >= 1 && (
                <button
                  onClick={() => startDictationPractice(resultsList, 'Nghe & Gõ nhóm từ vừa tra')}
                  className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-lg transition flex items-center shadow-sm"
                >
                  <Headphones className="w-3.5 h-3.5 mr-1.5" /> Nghe-Gõ
                </button>
              )}
              {validResultsCount >= 1 && (
                <button
                  onClick={() => openExportHub(resultsList, `Nhom_${validResultsCount}_tu_SAT`)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition flex items-center shadow-sm"
                  title="Xuất Excel (.xlsx), Quizlet/Anki hoặc in phiếu bài tập PDF"
                >
                  <Printer className="w-3.5 h-3.5 mr-1.5" /> Xuất / In PDF
                </button>
              )}
              {validResultsCount >= 2 && (
                <button
                  onClick={() => startMiniTest(resultsList)}
                  className="px-3 py-1.5 bg-[#004488] hover:bg-blue-800 text-amber-300 text-xs font-bold rounded-lg transition flex items-center shadow-sm"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 mr-1.5" /> Mini-Test nhóm này
                </button>
              )}
              {failedCount > 0 && !loading && (
                <button
                  onClick={handleRetryAllFailed}
                  className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-bold rounded-lg transition flex items-center"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1" /> Thử lại {failedCount} từ lỗi
                </button>
              )}
              <button
                onClick={() => {
                  setResultsList([]);
                  setActiveResultIndex(0);
                }}
                className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold rounded-lg transition flex items-center"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1" /> Xóa kết quả
              </button>
            </div>
          </div>

          {/* Quick Pill Switcher */}
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1 border-t border-slate-100">
            {resultsList.map((item, idx) => (
              <button
                key={`${item.word}_${idx}`}
                onClick={() => setActiveResultIndex(idx)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                  idx === activeResultIndex
                    ? 'bg-[#004488] text-amber-300 shadow-sm'
                    : item.isError
                      ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="opacity-70">#{idx + 1}</span>
                <span>{item.word}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE WORD CARD */}
      {activeResult && (
        <div className="space-y-6 pb-20 lg:pb-0">
          {/* HERO CARD */}
          {(() => {
            const conn = getConnotationStyle(activeResult.connotation);
            const ConnIcon = conn.Icon;
            return (
              <div
                className={`relative overflow-hidden rounded-2xl shadow-xl ${
                  activeResult.isError ? 'bg-slate-800' : 'bg-[#004488]'
                }`}
              >
                <div className="absolute top-0 right-0 w-64 h-64 bg-amber-400 opacity-10 rounded-full blur-3xl pointer-events-none"></div>
                <div className="p-6 md:p-8 relative z-10 text-white">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-3 font-sans">
                        <span className="inline-block px-3 py-0.5 bg-white/20 rounded-full text-xs font-bold tracking-wider uppercase text-amber-300">
                          {activeResult.type}
                        </span>
                        {resultsList.length > 1 && (
                          <span className="inline-block px-2.5 py-0.5 bg-amber-400/20 border border-amber-300/40 rounded-full text-xs font-bold text-amber-200">
                            #{activeResultIndex + 1} / {resultsList.length}
                          </span>
                        )}
                        {!activeResult.isError && (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${conn.badgeClass}`}
                          >
                            <ConnIcon className="w-3.5 h-3.5 mr-1" />
                            {conn.label}
                          </span>
                        )}
                      </div>

                      <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white mb-2 tracking-tight">
                        {activeResult.word}
                      </h1>

                      <div className="flex items-center space-x-2.5 text-slate-300 text-lg md:text-xl font-serif italic">
                        <span>{activeResult.phonetic}</span>
                        {!activeResult.isError && (
                          <>
                            <button
                              onClick={() => playAudio(activeResult.word)}
                              title={`Nghe phát âm (${speechRate}x)`}
                              className="p-2 bg-white/15 rounded-full hover:bg-amber-400 hover:text-[#004488] transition"
                            >
                              <Volume2 className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={toggleSpeechRate}
                              title="Đổi tốc độ đọc giữa 0.75x (chậm rõ) và 1.0x (chuẩn)"
                              className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded-full text-xs font-sans not-italic font-extrabold text-amber-200 transition"
                            >
                              {speechRate}x
                            </button>
                          </>
                        )}
                      </div>

                      {!activeResult.isError && activeResult.connotationNote && (
                        <p className="mt-2.5 text-xs sm:text-sm text-blue-100/90 font-sans">
                          Sắc thái SAT: <span className="font-semibold text-amber-200">{activeResult.connotationNote}</span>
                        </p>
                      )}

                      {/* FEATURE 2: GẮN TRẠNG THÁI THUỘC (SRS) NGAY TRÊN THẺ TỪ */}
                      {!activeResult.isError && (() => {
                        const curSrs = wordMastery[activeResult.word.toLowerCase()];
                        return (
                          <div className="mt-3.5 flex flex-wrap items-center gap-1.5 font-sans">
                            <span className="text-[11px] font-bold text-blue-200 uppercase mr-1">Mức độ thuộc:</span>
                            {Object.values(SRS_LEVELS).map((lvl) => {
                              const isActive = curSrs === lvl.id;
                              return (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  onClick={() => setWordSrsStatus(activeResult.word, lvl.id)}
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition flex items-center gap-1 ${
                                    isActive ? lvl.pillActive : lvl.pillIdle
                                  }`}
                                >
                                  {isActive && <Check className="w-3 h-3" />}
                                  {lvl.label}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="hidden sm:flex items-center gap-2">
                      {resultsList.length > 1 && (
                        <div className="flex items-center gap-1 mr-1">
                          <button
                            disabled={activeResultIndex === 0}
                            onClick={() => setActiveResultIndex((i) => Math.max(0, i - 1))}
                            className="p-2 bg-white/10 hover:bg-white/20 disabled:opacity-30 rounded-full transition"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            disabled={activeResultIndex === resultsList.length - 1}
                            onClick={() => setActiveResultIndex((i) => Math.min(resultsList.length - 1, i + 1))}
                            className="p-2 bg-white/10 hover:bg-white/20 disabled:opacity-30 rounded-full transition"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                      <div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center border border-white/20 shadow-inner">
                        <Star className="w-7 h-7 text-[#FFD700]" fill="#FFD700" />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-5 border-t border-white/15 space-y-1.5">
                    {!activeResult.isError && activeResult.meaning_en && (
                      <p className="text-sm md:text-base font-sans text-blue-100/95 font-medium">
                        <span className="text-amber-300 font-bold uppercase text-xs mr-1.5">SAT Def:</span>
                        {activeResult.meaning_en}
                      </p>
                    )}
                    <p className="text-2xl md:text-3xl font-serif text-amber-200 leading-relaxed">
                      "{activeResult.vietnamese}"
                    </p>
                  </div>

                  {activeResult.isError && (
                    <div className="mt-5 flex flex-wrap gap-3 font-sans">
                      <button
                        onClick={() => handleRetrySingleFailed(activeResultIndex)}
                        disabled={retryingWord === activeResult.word}
                        className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-sm rounded-xl transition flex items-center"
                      >
                        <RefreshCw className={`w-4 h-4 mr-2 ${retryingWord === activeResult.word ? 'animate-spin' : ''}`} />
                        {retryingWord === activeResult.word ? 'Đang thử lại...' : 'Thử lại từ này'}
                      </button>
                      <button
                        onClick={() => setShowCanvasGuide(true)}
                        className="px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white font-bold text-sm rounded-xl transition flex items-center"
                      >
                        <Sparkles className="w-4 h-4 mr-1.5 text-amber-300" /> Dùng bằng Gemini riêng
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* BLURB & ORIGIN */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl shadow-md border-l-8 border-amber-400 p-6">
              <div className="flex items-center mb-3 font-sans">
                <MessageCircle className="w-5 h-5 text-amber-600 mr-2" />
                <h3 className="text-sm font-bold text-[#004488] uppercase">The Blurb • Cách dùng SAT</h3>
              </div>
              <p className="text-lg text-slate-700 font-serif leading-relaxed">{activeResult.blurb}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-md border-l-8 border-slate-400 p-6">
              <div className="flex items-center mb-3 font-sans">
                <BookOpen className="w-5 h-5 text-slate-600 mr-2" />
                <h3 className="text-sm font-bold text-[#004488] uppercase">Gốc từ (Origin)</h3>
              </div>
              <p className="text-lg text-slate-700 font-serif leading-relaxed italic">{activeResult.origin}</p>
            </div>
          </div>

          {/* FEATURE 1.1: SAT CONFUSABLE WORDS WARNING */}
          {!activeResult.isError && activeResult.confusables?.length > 0 && (
            <div className="bg-amber-50/80 rounded-2xl shadow-sm border-2 border-amber-200 p-5 md:p-6 font-sans">
              <h3 className="text-sm font-extrabold text-amber-800 uppercase mb-3 flex items-center">
                <ShieldAlert className="w-5 h-5 mr-2 text-amber-600" /> Cảnh Báo Bẫy SAT — Từ Dễ Nhầm Lẫn
              </h3>
              <div className="grid gap-3">
                {activeResult.confusables.map((c, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-xl p-4 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-base text-[#004488]">{activeResult.word}</span>
                        <span className="text-xs font-bold text-amber-600">VS</span>
                        <button
                          onClick={() => handleSingleSearch(null, c.word)}
                          className="font-bold text-base text-rose-600 hover:underline flex items-center"
                          title="Nhấn để tra so sánh từ này"
                        >
                          {c.word} <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </button>
                        {c.meaning && (
                          <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                            {c.meaning}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{c.trap}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SYNONYMS & ANTONYMS */}
          {!activeResult.isError && (activeResult.synonyms?.length > 0 || activeResult.antonyms?.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 font-sans">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                <h4 className="font-bold text-[#004488] uppercase text-xs mb-3 flex items-center">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 mr-2"></span> Từ Đồng Nghĩa (Synonyms)
                </h4>
                <div className="flex flex-wrap gap-2">
                  {activeResult.synonyms?.map((syn, i) => (
                    <button
                      key={i}
                      onClick={() => handleSingleSearch(null, syn)}
                      className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-xs font-semibold border border-emerald-100 hover:bg-emerald-100 transition"
                    >
                      {syn}
                    </button>
                  ))}
                  {(!activeResult.synonyms || activeResult.synonyms.length === 0) && (
                    <span className="text-xs text-slate-400 italic">Thuật ngữ đặc thù / không có từ đồng nghĩa sát</span>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                <h4 className="font-bold text-[#004488] uppercase text-xs mb-3 flex items-center">
                  <span className="w-2 h-2 rounded-full bg-rose-500 mr-2"></span> Từ Trái Nghĩa (Antonyms)
                </h4>
                <div className="flex flex-wrap gap-2">
                  {activeResult.antonyms?.map((ant, i) => (
                    <button
                      key={i}
                      onClick={() => handleSingleSearch(null, ant)}
                      className="px-3 py-1 bg-rose-50 text-rose-700 rounded-lg text-xs font-semibold border border-rose-100 hover:bg-rose-100 transition"
                    >
                      {ant}
                    </button>
                  ))}
                  {(!activeResult.antonyms || activeResult.antonyms.length === 0) && (
                    <span className="text-xs text-slate-400 italic">Không có từ trái nghĩa trực tiếp</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* EXAMPLES */}
          {!activeResult.isError && activeResult.examples?.length > 0 && (
            <div className="bg-white rounded-2xl shadow-md p-6 border border-slate-100">
              <h3 className="text-sm font-bold text-[#004488] uppercase mb-4 font-sans flex items-center">
                <BookOpen className="w-4 h-4 mr-2 text-amber-500" /> Ngữ Cảnh Thực Chiến Digital SAT
              </h3>
              <div className="space-y-4">
                {activeResult.examples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="pl-4 border-l-4 border-slate-200 hover:border-[#004488] transition py-1"
                  >
                    <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider font-sans mb-1">
                      {ex.type}
                    </p>
                    <p className="text-lg text-slate-800 italic font-serif leading-relaxed">"{ex.text}"</p>
                    <p className="text-right text-[11px] text-slate-400 font-bold mt-1.5 uppercase font-sans">
                      — {ex.source}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FEATURE 1.3: LUYỆN ĐẶT CÂU ACTIVE RECALL (AI CHẤM ĐIỂM) */}
          {!activeResult.isError && (() => {
            const wordKey = activeResult.word.toLowerCase();
            const currentInput = sentenceInputs[wordKey] || '';
            const feedback = sentenceFeedbacks[wordKey];
            const isChecking = checkingSentenceWord === wordKey;

            return (
              <div className="bg-white rounded-2xl shadow-md border-2 border-blue-100 p-6 font-sans">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                  <h3 className="text-sm font-extrabold text-[#004488] uppercase flex items-center">
                    <PenTool className="w-4 h-4 mr-2 text-amber-500" /> Luyện Đặt Câu — AI Chấm Điểm (+20 XP)
                  </h3>
                  <span className="text-[11px] font-bold text-slate-400">Active Recall</span>
                </div>

                <p className="text-xs text-slate-600 mb-3">
                  Tự đặt 1 câu tiếng Anh có chứa từ <strong className="text-[#004488]">"{activeResult.word}"</strong> đúng sắc thái SAT. Đạt từ <strong>7/10</strong> điểm sẽ nhận thưởng <strong>+20 XP</strong>.
                </p>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={currentInput}
                    onChange={(e) =>
                      setSentenceInputs((prev) => ({ ...prev, [wordKey]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !isChecking) {
                        e.preventDefault();
                        handleCheckSentence(activeResult);
                      }
                    }}
                    placeholder={`Ví dụ: Write a sentence using "${activeResult.word}"...`}
                    className="flex-1 px-4 py-2.5 text-sm border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none"
                  />
                  <button
                    type="button"
                    disabled={isChecking}
                    onClick={() => handleCheckSentence(activeResult)}
                    className="px-5 py-2.5 bg-[#004488] hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-extrabold uppercase rounded-xl transition flex items-center justify-center flex-shrink-0"
                  >
                    {isChecking ? (
                      <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 mr-1.5" />
                    )}
                    {isChecking ? 'AI đang chấm...' : 'Chấm câu'}
                  </button>
                </div>

                {feedback && (
                  <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                          feedback.score >= 7
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Điểm SAT: {feedback.score}/10
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          feedback.grammarOk ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        Ngữ pháp: {feedback.grammarOk ? 'Đạt' : 'Cần sửa'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          feedback.connotationOk ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        Sắc thái SAT: {feedback.connotationOk ? 'Chuẩn' : 'Chưa khớp'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{feedback.feedback}</p>
                    {feedback.upgradedSentence && (
                      <div className="bg-blue-50/70 border-l-4 border-[#004488] p-3 rounded-r-lg">
                        <p className="text-[10px] font-extrabold text-[#004488] uppercase mb-1">
                          Phiên bản nâng cấp chuẩn Digital SAT:
                        </p>
                        <p className="text-sm font-serif italic text-slate-800">"{feedback.upgradedSentence}"</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* THÁP KIẾN THỨC SAT (3 TẦNG TĂNG DẦN ĐỘ KHÓ + ĐA DẠNG KIỂU HỎI) */}
          {!activeResult.isError && activeResult.quizzes?.length > 0 && (() => {
            const wordKey = activeResult.word.toLowerCase();
            const isOpen = !!quizOpenMap[wordKey];
            const quizzes = activeResult.quizzes;
            const curIdx = Math.min(quizIndexMap[wordKey] || 0, quizzes.length - 1);
            const currentQuiz = quizzes[curIdx];
            const statusKey = `${wordKey}_${curIdx}`;
            const status = quizStatusMap[statusKey];
            const selectedOpt = quizSelectedMap[statusKey];
            const wrongOpts = quizWrongOptionsMap[statusKey] || [];
            const hintOpen = !!quizHintOpenMap[statusKey];

            const conqueredCount = quizzes.reduce(
              (acc, _, i) => acc + (quizStatusMap[`${wordKey}_${i}`] === 'correct' ? 1 : 0),
              0
            );
            const allConquered = conqueredCount === quizzes.length && quizzes.length > 0;
            const tierMeta = [
              { title: 'Tầng 1 • Nền tảng', xp: XP_REWARDS.QUIZ_EASY, badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' },
              { title: 'Tầng 2 • Vận dụng', xp: XP_REWARDS.QUIZ_MEDIUM, badge: 'bg-amber-500/20 text-amber-200 border-amber-400/40' },
              { title: 'Tầng 3 • Thủ khoa 1600', xp: XP_REWARDS.QUIZ_HARD, badge: 'bg-rose-500/20 text-rose-200 border-rose-400/40' }
            ];

            return (
              <div className="bg-slate-900 rounded-2xl shadow-xl p-6 md:p-7 text-white relative overflow-hidden">
                <div className="flex flex-wrap justify-between items-center gap-2 mb-5 font-sans">
                  <div>
                    <h3 className="text-base md:text-lg font-extrabold text-[#FFD700] uppercase flex items-center">
                      <Brain className="w-5 h-5 mr-2" /> Tháp Kiến Thức SAT ({conqueredCount}/{quizzes.length} Tầng)
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      3 tầng tăng dần độ khó • Chinh phục 3/3 tầng nhận thêm +{XP_REWARDS.TOWER_COMPLETE_BONUS} XP Bonus
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={regeneratingQuizWord === wordKey}
                      onClick={() => handleRegenerateQuiz(activeResult)}
                      className="text-xs font-bold bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 px-3 py-1.5 rounded-full transition flex items-center disabled:opacity-50"
                      title="AI tạo bộ 3 câu hỏi hoàn toàn mới"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 mr-1 ${regeneratingQuizWord === wordKey ? 'animate-spin' : ''}`} />
                      {regeneratingQuizWord === wordKey ? 'Đang tạo...' : 'Đổi 3 câu mới'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuizOpenMap((prev) => ({ ...prev, [wordKey]: !isOpen }))}
                      className="text-xs font-bold bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full transition"
                    >
                      {isOpen ? 'Thu gọn' : 'Mở Quiz'}
                    </button>
                  </div>
                </div>

                {/* Thanh 3 tầng Tháp Kiến Thức */}
                <div className="grid grid-cols-3 gap-2 mb-5 font-sans">
                  {quizzes.map((q, idx) => {
                    const tStatus = quizStatusMap[`${wordKey}_${idx}`];
                    const isActiveTier = isOpen && idx === curIdx;
                    const meta = tierMeta[idx] || tierMeta[2];
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setQuizOpenMap((prev) => ({ ...prev, [wordKey]: true }));
                          setQuizIndexMap((prev) => ({ ...prev, [wordKey]: idx }));
                        }}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          isActiveTier
                            ? 'bg-white/15 border-amber-400 shadow-md'
                            : tStatus === 'correct'
                              ? 'bg-emerald-900/40 border-emerald-500/50 hover:bg-emerald-900/60'
                              : 'bg-white/5 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-extrabold text-amber-300 truncate">
                            {meta.title}
                          </span>
                          {tStatus === 'correct' ? (
                            <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                          ) : tStatus === 'incorrect' ? (
                            <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400">+{meta.xp}</span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-300 truncate mt-0.5">
                          {q.questionType || q.level}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {!isOpen ? (
                  <div className="text-center py-3 font-sans">
                    <button
                      type="button"
                      onClick={() => setQuizOpenMap((prev) => ({ ...prev, [wordKey]: true }))}
                      className="px-7 py-3 bg-[#004488] hover:bg-blue-700 text-amber-300 font-extrabold text-xs uppercase rounded-xl border border-blue-500 transition shadow-lg"
                    >
                      Bắt đầu leo Tháp Kiến Thức ({quizzes.length} tầng)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-sans">
                      <span className={`px-2.5 py-1 rounded-full font-bold border ${(tierMeta[curIdx] || tierMeta[2]).badge}`}>
                        {currentQuiz.level} • {currentQuiz.questionType}
                      </span>
                      <div className="flex items-center gap-2">
                        {currentQuiz.hint && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuizHintOpenMap((prev) => ({ ...prev, [statusKey]: !hintOpen }))
                            }
                            className="px-2.5 py-1 rounded-full bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 font-bold flex items-center transition"
                          >
                            <Lightbulb className="w-3.5 h-3.5 mr-1" />
                            {hintOpen ? 'Ẩn gợi ý' : 'Gợi ý tư duy'}
                          </button>
                        )}
                        <span className="text-slate-400 font-bold">
                          Tầng {curIdx + 1}/{quizzes.length}
                        </span>
                      </div>
                    </div>

                    {hintOpen && currentQuiz.hint && (
                      <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-100 text-xs font-sans flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
                        <span>{currentQuiz.hint}</span>
                      </div>
                    )}

                    <p className="text-base md:text-lg font-serif leading-relaxed bg-white/5 p-4 rounded-xl border-l-4 border-amber-400">
                      {currentQuiz.question}
                    </p>

                    <div className="grid grid-cols-1 gap-2.5 font-sans">
                      {currentQuiz.options.map((option, idx) => {
                        const letter = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
                        const isCorrectOpt = option.trim().toLowerCase() === currentQuiz.answer.trim().toLowerCase();
                        const isEliminated = wrongOpts.some((w) => w.trim().toLowerCase() === option.trim().toLowerCase());
                        const isSelected = selectedOpt === option;

                        let btnClass = 'bg-white/5 border-white/15 hover:bg-white/10 hover:border-amber-400 text-slate-100';
                        if (status === 'correct' && isCorrectOpt) {
                          btnClass = 'bg-emerald-600/35 border-emerald-400 text-emerald-100 font-bold';
                        } else if (isEliminated || (status === 'incorrect' && isSelected)) {
                          btnClass = 'bg-rose-900/30 border-rose-500/50 text-rose-200/75 line-through';
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={status === 'correct' || isEliminated}
                            onClick={() =>
                              handleQuizAnswer(wordKey, curIdx, option, currentQuiz.answer, quizzes.length)
                            }
                            className={`p-3.5 rounded-xl text-left text-sm transition border-2 flex justify-between items-center gap-2 ${btnClass}`}
                          >
                            <span>
                              <strong className="text-amber-300 mr-2">{letter}.</strong>
                              {option}
                            </span>
                            {status === 'correct' && isCorrectOpt && (
                              <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                            )}
                            {isEliminated && <XCircle className="w-5 h-5 text-rose-400 flex-shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {status && (
                      <div
                        className={`p-4 rounded-xl border-l-4 font-sans ${
                          status === 'correct'
                            ? 'bg-emerald-900/40 border-emerald-400'
                            : 'bg-slate-800 border-amber-400'
                        }`}
                      >
                        <p className="text-xs font-extrabold uppercase mb-1.5 flex items-center">
                          {status === 'correct' ? (
                            <span className="text-emerald-300">
                              Chính xác! +{(tierMeta[curIdx] || tierMeta[2]).xp} XP
                            </span>
                          ) : (
                            <span className="text-amber-300">Chưa đúng — hãy thử chọn phương án khác!</span>
                          )}
                        </p>
                        {status === 'correct' && (
                          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{currentQuiz.explanation}</p>
                        )}
                      </div>
                    )}

                    {allConquered && (
                      <div className="p-3.5 rounded-xl bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs font-sans font-bold flex items-center justify-between gap-2">
                        <span className="flex items-center">
                          <Crown className="w-4 h-4 mr-1.5 text-amber-300" />
                          Chúc mừng! Bạn đã chinh phục trọn vẹn 3/3 tầng Tháp Kiến Thức của từ "{activeResult.word}"!
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between items-center pt-2 font-sans">
                      <button
                        type="button"
                        disabled={curIdx === 0}
                        onClick={() => setQuizIndexMap((prev) => ({ ...prev, [wordKey]: Math.max(0, curIdx - 1) }))}
                        className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 text-xs font-bold flex items-center transition"
                      >
                        <ChevronLeft className="w-4 h-4 mr-1" /> Tầng trước
                      </button>
                      <button
                        type="button"
                        disabled={curIdx >= quizzes.length - 1}
                        onClick={() =>
                          setQuizIndexMap((prev) => ({ ...prev, [wordKey]: Math.min(quizzes.length - 1, curIdx + 1) }))
                        }
                        className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center transition disabled:opacity-30 ${
                          status === 'correct'
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        Lên tầng tiếp <ChevronRight className="w-4 h-4 ml-1" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* SUGGESTIONS */}
          {resultsList.length > 1 && (
            <div className="flex items-center justify-between gap-2 bg-white rounded-2xl p-3 border border-slate-200 shadow-sm font-sans">
              <button
                type="button"
                disabled={activeResultIndex === 0}
                onClick={() => {
                  setActiveResultIndex((i) => Math.max(0, i - 1));
                  resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-35 text-xs font-bold text-[#004488] flex items-center transition"
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Từ trước
              </button>
              <span className="text-xs font-extrabold text-slate-500">
                Từ #{activeResultIndex + 1} / {resultsList.length}
              </span>
              <button
                type="button"
                disabled={activeResultIndex === resultsList.length - 1}
                onClick={() => {
                  setActiveResultIndex((i) => Math.min(resultsList.length - 1, i + 1));
                  resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="px-3.5 py-2 rounded-xl bg-[#004488] hover:bg-blue-800 disabled:opacity-35 text-xs font-bold text-amber-300 flex items-center transition"
              >
                Từ tiếp <ChevronRight className="w-4 h-4 ml-1" />
              </button>
            </div>
          )}

          {!activeResult.isError && activeResult.suggestions?.length > 0 && (
            <div className="font-sans">
              <h3 className="text-sm font-bold text-[#004488] uppercase mb-3 flex items-center">
                <MapIcon className="w-4 h-4 mr-2 text-amber-500" /> Hành Trình Tiếp Theo (Từ SAT Liên Quan)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {activeResult.suggestions.map((w, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSingleSearch(null, w)}
                    className="bg-white p-4 rounded-xl shadow-sm border-2 border-slate-100 hover:border-amber-400 hover:shadow-md transition group text-left"
                  >
                    <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Gợi ý #{idx + 1}</p>
                    <p className="text-base font-bold text-[#004488] group-hover:text-amber-600 flex items-center justify-between">
                      <span>{w}</span>
                      <ArrowRight className="w-4 h-4 opacity-50 group-hover:opacity-100 transition" />
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-serif text-slate-800 relative overflow-x-hidden" ref={topRef}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,600;0,700;1,400&display=swap');
        .font-serif { font-family: 'Crimson Pro', Georgia, serif; }
        .text-gold { color: #FFD700; }
        .border-gold { border-color: #FFD700; }
        .logo-glow { box-shadow: 0 0 12px rgba(255, 215, 0, 0.45), inset 0 0 8px rgba(0, 68, 136, 0.25); }
      `}</style>

      {/* NOTIFICATION TOAST */}
      {notification && (
        <div className="fixed top-20 right-4 z-[120] max-w-sm bg-white border-l-4 border-emerald-500 shadow-2xl rounded-xl p-3.5 flex items-center gap-3 font-sans">
          <div
            className={`p-1.5 rounded-full flex-shrink-0 ${
              notification.type === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-[#004488]'
            }`}
          >
            {notification.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
          </div>
          <span className="text-xs sm:text-sm font-bold text-slate-700 leading-snug">{notification.message}</span>
        </div>
      )}

      {/* DAILY LOGIN BONUS MODAL */}
      {showDailyBonus && (
        <div
          className="fixed inset-0 z-[110] bg-black/75 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowDailyBonus(false)}
        >
          <div className="bg-white rounded-3xl p-7 text-center max-w-sm w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <Gift className="w-16 h-16 text-orange-500 mx-auto mb-3 animate-bounce" />
            <h2 className="text-xl font-extrabold text-[#004488] uppercase mb-1">Chào ngày mới!</h2>
            <p className="text-sm text-slate-600 mb-5">Phần thưởng điểm danh học SAT mỗi ngày dành cho bạn.</p>
            <div className="bg-orange-50 p-4 rounded-2xl mb-5 border border-orange-200">
              <p className="text-3xl font-extrabold text-orange-600">+{XP_REWARDS.DAILY_LOGIN} XP</p>
            </div>
            <button
              onClick={claimDailyBonus}
              className="w-full py-3 bg-[#004488] hover:bg-blue-800 text-white font-bold rounded-xl transition"
            >
              Nhận thưởng ngay
            </button>
          </div>
        </div>
      )}

      {/* BADGE DETAILS MODAL */}
      {showBadgeDetails && (
        <div
          className="fixed inset-0 z-[110] bg-black/75 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowBadgeDetails(null)}
        >
          <div className="bg-white rounded-3xl p-7 text-center max-w-sm w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div
              className={`w-16 h-16 mx-auto mb-3 rounded-full flex items-center justify-center border-4 ${
                level >= showBadgeDetails
                  ? 'bg-amber-100 text-amber-600 border-amber-400'
                  : 'bg-slate-100 text-slate-300 border-slate-300'
              }`}
            >
              {showBadgeDetails === 5 ? <Medal className="w-8 h-8" /> : showBadgeDetails === 10 ? <Star className="w-8 h-8" /> : <Trophy className="w-8 h-8" />}
            </div>
            <h2 className="text-lg font-extrabold text-[#004488] mb-2">Huy Hiệu Level {showBadgeDetails}</h2>
            <p className="text-sm text-slate-600 mb-5">
              {level >= showBadgeDetails
                ? 'Bạn đã mở khóa huy hiệu này. Tiếp tục giữ vững phong độ Thủ Khoa nhé!'
                : `Cần đạt Level ${showBadgeDetails} để mở khóa huy hiệu này.`}
            </p>
            <button
              onClick={() => setShowBadgeDetails(null)}
              className="px-6 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-bold text-sm transition"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* LEVEL UP MODAL */}
      {showLevelUp && (
        <div
          className="fixed inset-0 z-[110] bg-black/75 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowLevelUp(false)}
        >
          <div className="bg-white rounded-3xl p-7 text-center max-w-sm w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <Crown className="w-16 h-16 text-amber-500 mx-auto mb-3" />
            <h2 className="text-2xl font-extrabold text-[#004488] uppercase mb-1">Thăng Cấp!</h2>
            <p className="text-base font-bold text-slate-600 mb-4">Chào mừng bạn lên Level {level}</p>
            <div className="bg-blue-50 p-4 rounded-2xl mb-5 border border-blue-100">
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">Danh hiệu hiện tại</p>
              <p className="text-xl font-extrabold text-amber-600">{getCurrentRank().title}</p>
            </div>
            <button
              onClick={() => setShowLevelUp(false)}
              className="w-full py-3 bg-[#004488] hover:bg-blue-800 text-white font-bold rounded-xl transition"
            >
              Tiếp tục chinh phục
            </button>
          </div>
        </div>
      )}

      {/* CURRICULUM 80-SESSION SUMMARY MODAL */}
      {showCurriculumModal && (
        <div
          className="fixed inset-0 z-[105] bg-slate-900/85 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowCurriculumModal(false)}
        >
          <div
            className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm sm:text-base flex items-center">
                <GraduationCap className="w-5 h-5 mr-2 text-amber-300" />
                Bảng Thống Kê Toàn Hệ Thống (4 Khóa • 80 Buổi Digital SAT)
              </h3>
              <button onClick={() => setShowCurriculumModal(false)} className="p-1 hover:bg-white/15 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 border-b flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: 'Tất cả (80 buổi)' },
                { id: 'CORE', label: 'Level Core (20)' },
                { id: 'B', label: 'Level B (20)' },
                { id: 'C', label: 'Level C (20)' },
                { id: 'D', label: 'Level D (20)' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCurriculumModalFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    curriculumModalFilter === tab.id
                      ? 'bg-[#004488] text-amber-300'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto flex-1 p-4">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-[#004488] text-left">
                    <th className="p-2 border border-slate-200">Khóa</th>
                    <th className="p-2 border border-slate-200">Buổi</th>
                    <th className="p-2 border border-slate-200">Nội dung & Sub-list đã khớp</th>
                    <th className="p-2 border border-slate-200 text-center">Số từ</th>
                    <th className="p-2 border border-slate-200 text-center">Mã / Mở</th>
                  </tr>
                </thead>
                <tbody>
                  {VOCAB_COM_CURRICULUM.filter(
                    (d) => curriculumModalFilter === 'ALL' || d.level === curriculumModalFilter
                  ).map((deck) => {
                    const meta = COURSE_LEVEL_META[deck.level] || COURSE_LEVEL_META.CORE;
                    const shortCode = getDeckShortCode(deck);
                    return (
                      <tr key={deck.id} className="hover:bg-blue-50/50 transition">
                        <td className="p-2 border border-slate-200 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${meta.badgeClass}`}>
                            {meta.name}
                          </span>
                        </td>
                        <td className="p-2 border border-slate-200 font-bold text-[#004488] whitespace-nowrap">
                          {deck.badge}
                        </td>
                        <td className="p-2 border border-slate-200">
                          <p className="font-bold text-slate-800">{deck.title}</p>
                          <p className="text-[11px] text-slate-500">{deck.subListsMatched}</p>
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-bold text-slate-700 whitespace-nowrap">
                          {deck.words.length > 0
                            ? deck.words.length
                            : deck.sessionType === 'custom_submission'
                              ? '≥20'
                              : `${deck.reviewConfig?.count || 25} (ôn)`}
                        </td>
                        <td className="p-2 border border-slate-200 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCourseLevel(deck.level);
                              setSelectedVocabGroup('ALL');
                              setSelectedSubjectTag('ALL');
                              setSelectedDeckId(deck.id);
                              setSearchMode('vocabcom');
                              setActiveTab('study');
                              setShowCurriculumModal(false);
                              showNotification(`Đã mở ${meta.name} — ${deck.badge} (${shortCode})!`, 'success');
                            }}
                            className="px-2.5 py-1 bg-[#004488] hover:bg-blue-800 text-amber-300 font-extrabold text-[10px] rounded-lg transition"
                          >
                            {shortCode} ↗
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CÁCH 2: HƯỚNG DẪN HỌC SINH DÙNG HẠN MỨC GEMINI CÁ NHÂN (KHÔNG TÍNH VÀO TỔNG LỚP) */}
      {showCanvasGuide && (
        <div
          className="fixed inset-0 z-[110] bg-slate-900/80 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowCanvasGuide(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start gap-3">
              <div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase mb-1">
                  Cách 2 • Khuyên dùng cho học sinh
                </span>
                <h3 className="text-lg font-extrabold text-[#004488] flex items-center">
                  <Sparkles className="w-5 h-5 mr-1.5 text-amber-500" /> Chạy Bằng Tài Khoản Gemini Riêng
                </h3>
              </div>
              <button onClick={() => setShowCanvasGuide(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Để mỗi học sinh sử dụng <strong>hạn mức AI của chính tài khoản Google mình đang đăng nhập</strong> (không bị tính vào tổng lớp và không cần tạo API Key), hãy làm đúng 3 bước sau:
            </p>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#004488] text-amber-300 font-extrabold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <p className="font-extrabold text-[#004488]">Đăng nhập tài khoản Gemini cá nhân</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Mở link bằng <strong>Chrome hoặc Safari</strong> và đăng nhập sẵn Gmail cá nhân của em tại Gemini.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <p className="font-extrabold text-amber-900">Nhấn "Dùng thử Gemini Canvas" (góc dưới bên phải)</p>
                  <p className="text-xs text-slate-700 mt-0.5">
                    Nhìn xuống góc dưới cùng bên phải màn hình chia sẻ, bấm nút <strong>✨ Dùng thử Gemini Canvas</strong> (hoặc <em>Try Gemini Canvas</em>) để nhân bản ứng dụng sang phiên Gemini cá nhân của em.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <p className="font-extrabold text-emerald-900">Bấm Preview & học không giới hạn theo hạn mức riêng</p>
                  <p className="text-xs text-slate-700 mt-0.5">
                    Từ lúc này, mọi lượt tra từ, Bulk Search, Đoạn đọc AI và Chấm câu đều chạy trực tiếp trên hạn mức Gemini cá nhân của em — không còn bị nghẽn khi cả lớp cùng học!
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
              <strong className="text-[#004488]">Mẹo giữ tiến độ:</strong> Nếu em học trên nhiều thiết bị, bấm biểu tượng bánh răng <strong>⚙️ → Tải bản sao lưu (.json)</strong> để mang toàn bộ XP, Streak và Kho từ sang máy mới.
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowCanvasGuide(false);
                  setShowSettingsModal(true);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                Cài đặt & Backup
              </button>
              <button
                type="button"
                onClick={() => setShowCanvasGuide(false)}
                className="px-5 py-2 text-xs font-extrabold text-white bg-[#004488] hover:bg-blue-800 rounded-xl"
              >
                Đã hiểu — Bắt đầu học
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS / BACKUP / QUICK ASSIGN MODAL */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowSettingsModal(false)}
        >
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl max-h-[90vh] overflow-y-auto space-y-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#004488] flex items-center">
                <Settings className="w-5 h-5 mr-2 text-amber-500" /> Cài Đặt & Sao Lưu Tiến Độ
              </h3>
              <button onClick={() => setShowSettingsModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* CÁCH 2: DÙNG HẠN MỨC TÀI KHOẢN GEMINI CÁ NHÂN */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border-2 border-emerald-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-emerald-900 uppercase flex items-center">
                  <Sparkles className="w-4 h-4 mr-1.5 text-emerald-600" /> Dùng hạn mức Gemini riêng (Cách 2)
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white">
                  Khuyên dùng
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Để dùng chính hạn mức tài khoản Gemini của em (không tính vào tổng lớp): đăng nhập Gemini cá nhân rồi bấm <strong>"Dùng thử Gemini Canvas"</strong> ở góc dưới phải màn hình.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowSettingsModal(false);
                  setShowCanvasGuide(true);
                }}
                className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl transition flex items-center justify-center"
              >
                <Sparkles className="w-3.5 h-3.5 mr-1.5" /> Xem hướng dẫn 3 bước chi tiết
              </button>
            </div>

            {/* Feature 7: Backup & Restore JSON */}
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
              <h4 className="text-xs font-extrabold text-[#004488] uppercase flex items-center">
                <Download className="w-4 h-4 mr-1.5 text-blue-600" /> Sao lưu & Khôi phục tiến độ (JSON)
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Lưu toàn bộ XP, Level, Streak, Kho từ đã học ({history.length} từ) và trạng thái SRS ra file để mang sang máy khác không mất dữ liệu.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportBackupJson}
                  className="py-2 px-3 bg-[#004488] hover:bg-blue-800 text-white text-xs font-bold rounded-xl transition flex items-center justify-center"
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" /> Tải bản sao lưu
                </button>
                <button
                  type="button"
                  onClick={() => backupFileInputRef.current?.click()}
                  className="py-2 px-3 bg-white hover:bg-slate-50 text-[#004488] border border-blue-300 text-xs font-bold rounded-xl transition flex items-center justify-center"
                >
                  <Upload className="w-3.5 h-3.5 mr-1.5" /> Khôi phục JSON
                </button>
              </div>
              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackupJson}
                className="hidden"
              />
            </div>

            {/* Feature 4: Nhập Link / Mã giao bài thủ công */}
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <h4 className="text-xs font-extrabold text-amber-900 uppercase flex items-center">
                <LinkIcon className="w-4 h-4 mr-1.5 text-amber-600" /> Mở nhanh Mã / Link giao bài của Giáo viên
              </h4>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={importAssignInput}
                  onChange={(e) => setImportAssignInput(e.target.value)}
                  placeholder="Nhập mã (B-03, C-05) hoặc dán link..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg outline-none focus:border-[#004488]"
                />
                <button
                  type="button"
                  onClick={() => handleApplyAssignmentLink(importAssignInput)}
                  className="px-3 py-2 bg-amber-400 hover:bg-amber-300 text-[#004488] text-xs font-extrabold rounded-lg"
                >
                  Mở bài
                </button>
              </div>
            </div>

            {/* Tùy chọn nâng cao (thu gọn): API Key dự phòng nếu giáo viên muốn dùng ngoài Gemini Canvas */}
            <div className="border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setShowAdvancedApiKey((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold text-slate-500 hover:text-[#004488] transition"
              >
                <span>
                  Tùy chọn nâng cao: API Key dự phòng{' '}
                  {customApiKey
                    ? quotaAccountLabel
                      ? `(Đang bật: ${quotaAccountLabel})`
                      : '(Đang bật)'
                    : '(Không bắt buộc)'}
                </span>
                <ChevronRight className={`w-4 h-4 transition-transform ${showAdvancedApiKey ? 'rotate-90' : ''}`} />
              </button>

              {showAdvancedApiKey && (
                <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Chỉ dùng khi chạy ngoài môi trường Gemini Canvas hoặc muốn gắn API Key riêng từ{' '}
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#004488] font-bold hover:underline"
                    >
                      Google AI Studio ↗
                    </a>
                  </p>
                  <input
                    type="text"
                    value={tempQuotaLabel}
                    onChange={(e) => setTempQuotaLabel(e.target.value)}
                    placeholder="Nhãn gợi nhớ (tùy chọn)"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-[#004488] outline-none"
                  />
                  <input
                    type="password"
                    value={tempApiKey}
                    onChange={(e) => setTempApiKey(e.target.value)}
                    placeholder="Dán mã AIzaSy... (để trống = mặc định)"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:border-[#004488] outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    {customApiKey && (
                      <button
                        type="button"
                        onClick={() => {
                          setTempApiKey('');
                          setCustomApiKey('');
                          setTempQuotaLabel('');
                          setQuotaAccountLabel('');
                          safeStorage.removeItem('sat_custom_gemini_key');
                          safeStorage.removeItem('sat_custom_quota_label');
                          showNotification("Đã xóa API Key dự phòng, quay về mặc định!", "info");
                        }}
                        className="px-3 py-1.5 text-[11px] font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
                      >
                        Xóa key
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = tempApiKey.trim();
                        const trimmedLabel = tempQuotaLabel.trim();
                        setCustomApiKey(trimmed);
                        setQuotaAccountLabel(trimmedLabel);
                        setQuotaLimitHit(false);
                        if (trimmed) {
                          safeStorage.setItem('sat_custom_gemini_key', trimmed);
                          if (trimmedLabel) safeStorage.setItem('sat_custom_quota_label', trimmedLabel);
                          else safeStorage.removeItem('sat_custom_quota_label');
                          showNotification("Đã lưu API Key dự phòng!", "success");
                        } else {
                          safeStorage.removeItem('sat_custom_gemini_key');
                          safeStorage.removeItem('sat_custom_quota_label');
                          showNotification("Đang sử dụng cấu hình mặc định!", "info");
                        }
                      }}
                      className="px-3.5 py-1.5 text-[11px] font-extrabold text-white bg-[#004488] hover:bg-blue-800 rounded-lg"
                    >
                      Lưu Key
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FEATURE 1: AI READING PASSAGE MODAL (ĐOẠN ĐỌC DIGITAL SAT THỰC CHIẾN) */}
      {readingModalOpen && (
        <div
          className="fixed inset-0 z-[105] bg-slate-900/90 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => !readingLoading && setReadingModalOpen(false)}
        >
          <div
            className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center">
                  <BookOpen className="w-5 h-5 mr-2 text-amber-300" />
                  Đoạn Đọc Thực Chiến Digital SAT (AI Reading Passage)
                </h3>
                {readingData?.label && <p className="text-[11px] text-blue-200">Nguồn từ: {readingData.label}</p>}
              </div>
              <button onClick={() => setReadingModalOpen(false)} className="p-1 hover:bg-white/15 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {readingLoading ? (
                <div className="py-16 text-center space-y-4">
                  <RefreshCw className="w-12 h-12 text-[#004488] animate-spin mx-auto" />
                  <p className="text-sm font-bold text-[#004488]">
                    AI đang ghép 5–6 từ vựng vào đoạn đọc Digital SAT ~120 từ kèm 3 câu hỏi chuẩn đề thi...
                  </p>
                </div>
              ) : readingData ? (() => {
                const answeredCount = Object.keys(readingAnswers).length;
                const allAnswered = answeredCount >= readingData.questions.length;
                const correctCount = readingData.questions.reduce((acc, q, idx) => {
                  const picked = readingAnswers[idx];
                  return acc + (picked && picked.trim().toLowerCase() === q.answer.trim().toLowerCase() ? 1 : 0);
                }, 0);

                // Render đoạn văn với highlight các từ mục tiêu bọc trong **...**
                const segments = readingData.passage.split(/(\*\*.*?\*\*)/g);

                return (
                  <>
                    <div className="bg-slate-50 border-2 border-blue-100 rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 bg-blue-100 text-[#004488] rounded-full text-[11px] font-extrabold uppercase">
                          {readingData.topic}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {readingData.targetWordsUsed.map((w, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded text-[11px] font-bold"
                            >
                              {w}
                            </span>
                          ))}
                        </div>
                      </div>
                      <h4 className="text-lg font-bold font-serif text-[#004488]">{readingData.title}</h4>
                      <p className="text-base sm:text-lg font-serif text-slate-800 leading-relaxed">
                        {segments.map((seg, idx) =>
                          seg.startsWith('**') && seg.endsWith('**') ? (
                            <mark
                              key={idx}
                              className="bg-amber-200/80 text-[#004488] font-bold px-1 rounded"
                            >
                              {seg.slice(2, -2)}
                            </mark>
                          ) : (
                            <React.Fragment key={idx}>{seg}</React.Fragment>
                          )
                        )}
                      </p>
                    </div>

                    <div className="space-y-4">
                      {readingData.questions.map((q, qIdx) => {
                        const chosen = readingAnswers[qIdx];
                        return (
                          <div key={qIdx} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-extrabold uppercase">
                                Câu {qIdx + 1} • {q.skill}
                              </span>
                            </div>
                            <p className="font-serif text-base font-bold text-slate-800">{q.question}</p>
                            <div className="grid grid-cols-1 gap-2">
                              {q.options.map((opt, oIdx) => {
                                const isCorrect = opt.trim().toLowerCase() === q.answer.trim().toLowerCase();
                                const isPicked = chosen === opt;
                                let cls = 'border-slate-200 hover:border-[#004488] hover:bg-blue-50 text-slate-700';
                                if (chosen) {
                                  if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold';
                                  else if (isPicked) cls = 'border-rose-400 bg-rose-50 text-rose-800';
                                  else cls = 'border-slate-100 text-slate-400 opacity-75';
                                }
                                return (
                                  <button
                                    key={oIdx}
                                    type="button"
                                    disabled={!!chosen}
                                    onClick={() => {
                                      const matchedTarget = (readingData.targetWordsUsed || []).find((tw) =>
                                        q.question.toLowerCase().includes(String(tw).toLowerCase())
                                      );
                                      if (opt.trim().toLowerCase() !== q.answer.trim().toLowerCase() && matchedTarget) {
                                        recordMissedWord(matchedTarget);
                                      }
                                      setReadingAnswers((prev) => ({ ...prev, [qIdx]: opt }));
                                    }}
                                    className={`p-3 rounded-xl border-2 text-left text-xs sm:text-sm transition flex justify-between items-center ${cls}`}
                                  >
                                    <span>
                                      <strong className="mr-1.5">{['A', 'B', 'C', 'D'][oIdx]}.</strong>
                                      {opt}
                                    </span>
                                    {chosen && isCorrect && <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
                                    {chosen && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />}
                                  </button>
                                );
                              })}
                            </div>
                            {chosen && (
                              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-slate-700">
                                <strong className="text-[#004488]">Giải thích:</strong> {q.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {allAnswered && (
                      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-extrabold text-emerald-800">
                            Kết quả đoạn đọc: Đúng {correctCount}/{readingData.questions.length} câu!
                          </p>
                          <p className="text-xs text-emerald-700">
                            Thưởng: +{correctCount * XP_REWARDS.READING_PASSAGE_CORRECT} XP
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {!readingXpClaimed && (
                            <button
                              type="button"
                              onClick={() => {
                                if (correctCount > 0) addXP(correctCount * XP_REWARDS.READING_PASSAGE_CORRECT);
                                updateDailyStat((s) => ({ readingPassagesDone: s.readingPassagesDone + 1 }));
                                setReadingXpClaimed(true);
                              }}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl"
                            >
                              Nhận thưởng XP
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReadingModalOpen(false)}
                            className="px-4 py-2 bg-[#004488] hover:bg-blue-800 text-white text-xs font-bold rounded-xl"
                          >
                            Đóng
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                );
              })() : null}
            </div>
          </div>
        </div>
      )}

      {/* FEATURE 3: STUDENT STUDY REPORT CARD MODAL (PHIẾU BÁO CÁO NỘP BÀI) */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-[105] bg-slate-900/85 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
              <h3 className="font-bold text-sm sm:text-base flex items-center">
                <Award className="w-5 h-5 mr-2 text-amber-300" /> Phiếu Báo Cáo Nộp Bài Cuối Buổi
              </h3>
              <button onClick={() => setShowReportModal(false)} className="p-1 hover:bg-white/15 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Nhập Họ tên & Lớp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Họ và tên học sinh</label>
                  <input
                    type="text"
                    value={studentProfile.name}
                    onChange={(e) => {
                      const next = { ...studentProfile, name: e.target.value };
                      setStudentProfile(next);
                      safeStorage.setItem('sat_student_profile_v1', JSON.stringify(next));
                    }}
                    placeholder="Vd: Nguyễn Minh Khôi"
                    className="w-full px-3 py-2 text-sm border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">Lớp đang theo học</label>
                  <select
                    value={studentProfile.courseClass}
                    onChange={(e) => {
                      const next = { ...studentProfile, courseClass: e.target.value };
                      setStudentProfile(next);
                      safeStorage.setItem('sat_student_profile_v1', JSON.stringify(next));
                    }}
                    className="w-full px-3 py-2 text-sm border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none font-bold text-[#004488]"
                  >
                    <option value="Level Core">Level Core</option>
                    <option value="Level B">Level B</option>
                    <option value="Level C">Level C</option>
                    <option value="Level D">Level D</option>
                  </select>
                </div>
              </div>

              {/* THẺ BÁO CÁO ĐẸP ĐỂ CHỤP MÀN HÌNH NỘP ZALO */}
              <div className="rounded-2xl overflow-hidden border-2 border-[#004488] shadow-lg bg-gradient-to-br from-[#004488] via-[#00356b] to-slate-900 text-white p-5 space-y-4">
                <div className="flex justify-between items-start border-b border-white/15 pb-3">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                      SAT Thủ Khoa Đức An • 20 điểm 1600 SAT
                    </p>
                    <h4 className="text-lg font-extrabold mt-0.5">PHIẾU HOÀN THÀNH BÀI TẬP</h4>
                  </div>
                  <span className="px-2.5 py-1 bg-amber-400 text-[#004488] rounded-full text-[11px] font-extrabold">
                    {new Date().toLocaleDateString('vi-VN')}
                  </span>
                </div>

                <div className="flex flex-wrap justify-between items-center bg-white/10 rounded-xl p-3 gap-2">
                  <div>
                    <p className="text-[10px] uppercase text-blue-200 font-bold">Học viên</p>
                    <p className="text-base font-extrabold text-white">
                      {studentProfile.name.trim() || 'Chưa nhập họ tên'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 bg-white/20 rounded-lg text-xs font-extrabold text-amber-300">
                      {studentProfile.courseClass}
                    </span>
                    <p className="text-[11px] text-blue-200 mt-1">
                      Level {level} • {xp.toLocaleString()} XP
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-blue-200 uppercase font-bold">Từ học hôm nay</p>
                    <p className="text-xl font-extrabold text-amber-300">{wordsToday}/{DAILY_GOAL}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-blue-200 uppercase font-bold">Chuỗi Streak</p>
                    <p className="text-xl font-extrabold text-orange-300">{streak} ngày</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-blue-200 uppercase font-bold">Đỉnh Tháp SAT</p>
                    <p className="text-xl font-extrabold text-emerald-300">{dailyStats.towersConquered}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-blue-200 uppercase font-bold">Mini-Test</p>
                    <p className="text-lg font-extrabold text-amber-200">{dailyStats.miniTestBest || '—'}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-blue-200 uppercase font-bold">Câu đạt ≥7/10</p>
                    <p className="text-xl font-extrabold text-sky-300">{dailyStats.sentencesPassed}</p>
                  </div>
                  <div className="bg-white/10 rounded-xl p-2.5">
                    <p className="text-[10px] text-blue-200 uppercase font-bold">Đọc AI / Nghe</p>
                    <p className="text-lg font-extrabold text-purple-200">
                      {dailyStats.readingPassagesDone} / {dailyStats.dictationCorrect}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/15 flex justify-between items-center text-[11px] text-blue-200">
                  <span>Tổng kho từ: <strong className="text-white">{history.length} từ</strong></span>
                  <span>
                    SRS: <strong className="text-emerald-300">{srsMasteredWords.length} thuộc</strong> •{' '}
                    <strong className="text-rose-300">{srsHardWords.length} hay quên</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2">
                <p className="text-[11px] text-slate-500">
                  Mẹo: Chụp màn hình thẻ xanh trên hoặc bấm nút bên phải để dán nộp vào nhóm Zalo lớp.
                </p>
                <button
                  type="button"
                  onClick={handleCopyStudentReport}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#004488] hover:bg-blue-800 text-white text-xs font-extrabold rounded-xl flex items-center justify-center shadow-sm"
                >
                  <Copy className="w-4 h-4 mr-1.5" /> Copy văn bản nộp Zalo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FEATURE 4: TEACHER ASSIGNMENT LINK MODAL (LINK & MÃ GIAO BÀI CHUẨN ZALO) */}
      {assignLinkModalOpen && (
        <div
          className="fixed inset-0 z-[105] bg-slate-900/80 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setAssignLinkModalOpen(false)}
        >
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="text-base font-extrabold text-[#004488] flex items-center">
                <LinkIcon className="w-5 h-5 mr-2 text-amber-500" /> Giao Bài Nhanh Vào Nhóm Zalo
              </h3>
              <button onClick={() => setAssignLinkModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-500">Bài giao đã chọn</p>
                <p className="text-xs font-extrabold text-[#004488]">{assignLinkLabel}</p>
              </div>
              {assignShortCode && !assignShortCode.startsWith('WORDS:') && (
                <button
                  type="button"
                  onClick={() => copyTextToClipboard(assignShortCode, `Đã copy mã mở nhanh "${assignShortCode}"!`)}
                  className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-xs rounded-lg flex-shrink-0"
                  title="Bấm để copy mã ngắn"
                >
                  Mã: {assignShortCode}
                </button>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase block">
                Link Share Gemini lớp học (có thể sửa khi cập nhật bản mới):
              </label>
              <input
                type="url"
                value={publicShareUrl}
                onChange={(e) => {
                  const nextUrl = e.target.value;
                  setPublicShareUrl(nextUrl);
                  safeStorage.setItem('sat_public_share_url_v1', nextUrl);
                  const cleanBase = nextUrl.trim().replace(/[?#].*$/, '') || DEFAULT_SHARE_URL;
                  setAssignZaloMessage((prev) =>
                    prev.replace(/🔗 Link vào học: [^\n]+/, `🔗 Link vào học: ${cleanBase}`)
                  );
                  setAssignLinkUrl((prev) => {
                    const q = prev.includes('?') ? prev.slice(prev.indexOf('?')) : '';
                    return `${cleanBase}${q}`;
                  });
                }}
                placeholder="https://share.gemini.google/..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#004488]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase block">
                Mẫu tin nhắn giao bài hoàn chỉnh (Copy gửi thẳng vào Zalo lớp):
              </label>
              <textarea
                readOnly
                rows={7}
                value={assignZaloMessage}
                onFocus={(e) => e.target.select()}
                className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => copyTextToClipboard(assignLinkUrl, "Đã copy đường link giao bài!")}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center"
              >
                <LinkIcon className="w-3.5 h-3.5 mr-1.5" /> Copy riêng Link
              </button>
              <button
                type="button"
                onClick={() => copyTextToClipboard(assignZaloMessage, "Đã copy trọn bộ tin nhắn giao bài Zalo!")}
                className="px-5 py-2.5 bg-[#004488] hover:bg-blue-800 text-white text-xs font-extrabold rounded-xl flex items-center shadow-sm"
              >
                <Copy className="w-4 h-4 mr-1.5" /> Copy tin nhắn gửi Zalo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FEATURE 5: EXPORT HUB (EXCEL .XLSX • QUIZLET / ANKI • PHIẾU IN PDF WORKSHEET) */}
      {exportModalOpen && exportSourceItems && (
        <div
          className="fixed inset-0 z-[105] bg-slate-900/85 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setExportModalOpen(false)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center">
                  <Printer className="w-5 h-5 mr-2 text-amber-300" /> Xuất Tài Liệu & In Phiếu PDF ({exportSourceItems.length} từ)
                </h3>
                <p className="text-[11px] text-blue-200">{exportTitle}</p>
              </div>
              <button onClick={() => setExportModalOpen(false)} className="p-1 hover:bg-white/15 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* 1. Excel .xlsx */}
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-emerald-900 flex items-center">
                    <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" /> 1. Xuất Microsoft Excel (.xlsx) chuẩn gốc
                  </h4>
                  <p className="text-xs text-emerald-800/80 mt-0.5">
                    Mở trực tiếp bằng Excel mọi ngôn ngữ Windows/Mac hoặc Google Sheets không lỗi cột, không lỗi font.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => exportToExcel(exportSourceItems, exportTitle)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl flex items-center shadow-sm"
                >
                  <Download className="w-4 h-4 mr-1.5" /> Tải Excel (.xlsx)
                </button>
              </div>

              {/* 2. Quizlet / Anki */}
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-[#004488] flex items-center">
                      <Layers className="w-4 h-4 mr-1.5 text-blue-600" /> 2. Nhập thẳng sang Quizlet / Anki
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Định dạng chuẩn Tab-Separated (Từ [Tab] Nghĩa SAT, Sắc thái, Đồng nghĩa, Ví dụ).
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyTextToClipboard(
                          buildQuizletAnkiText(exportSourceItems),
                          `Đã copy ${exportSourceItems.length} thẻ chuẩn Quizlet (vào Quizlet → Import → dán trực tiếp)!`
                        )
                      }
                      className="px-3.5 py-2 bg-[#004488] hover:bg-blue-800 text-white text-xs font-bold rounded-xl flex items-center"
                    >
                      <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy Quizlet
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadAnkiTxt(exportSourceItems, exportTitle)}
                      className="px-3.5 py-2 bg-white hover:bg-blue-100 text-[#004488] border border-blue-300 text-xs font-bold rounded-xl flex items-center"
                    >
                      <Download className="w-3.5 h-3.5 mr-1.5" /> Tải Anki (.txt)
                    </button>
                  </div>
                </div>
              </div>

              {/* 3. Phiếu in PDF (Worksheet: Bản Học Sinh / Bản Giáo Viên) */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-amber-900 flex items-center">
                      <Printer className="w-4 h-4 mr-1.5 text-amber-600" /> 3. In Phiếu Bài Tập PDF (Worksheet)
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Chọn bản dành cho Học sinh (để trống tự điền & làm quiz) hoặc bản Giáo viên (đủ đáp án & giải thích).
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWorksheetMode('student')}
                    className={`p-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                      worksheetMode === 'student'
                        ? 'bg-[#004488] text-amber-300 border-[#004488]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-[#004488]'
                    }`}
                  >
                    Bản Học Sinh (Phiếu bài tập)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorksheetMode('teacher')}
                    className={`p-2.5 rounded-xl border-2 text-xs font-extrabold transition ${
                      worksheetMode === 'teacher'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-600'
                    }`}
                  >
                    Bản Giáo Viên (Có đáp án)
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setWorksheetPreviewOpen(true)}
                    className="px-4 py-2.5 bg-white hover:bg-amber-100 text-[#004488] border border-amber-300 font-bold text-xs rounded-xl flex items-center justify-center"
                  >
                    <BookOpen className="w-4 h-4 mr-1.5" /> Xem trước ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenPrintWorksheet(exportSourceItems, worksheetMode, exportTitle)}
                    className="flex-1 py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-[#004488] font-extrabold text-xs uppercase rounded-xl flex items-center justify-center shadow-sm"
                  >
                    <Printer className="w-4 h-4 mr-1.5" /> Mở bản in / Lưu PDF ({worksheetMode === 'teacher' ? 'Giáo viên' : 'Học sinh'})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP WORKSHEET PREVIEW MODAL (KHÔNG BỊ POPUP BLOCKER CHẶN TRÊN GEMINI SHARE) */}
      {worksheetPreviewOpen && exportSourceItems && (
        <div
          className="fixed inset-0 z-[115] bg-slate-900/90 flex items-center justify-center p-4 backdrop-blur-sm font-sans"
          onClick={() => setWorksheetPreviewOpen(false)}
        >
          <div
            className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-[#004488] text-white flex flex-wrap justify-between items-center gap-2">
              <h3 className="font-bold text-sm flex items-center">
                <Printer className="w-4 h-4 mr-2 text-amber-300" />
                Xem trước Phiếu In — {worksheetMode === 'teacher' ? 'Bản Giáo Viên (Có đáp án)' : 'Bản Học Sinh (Bài tập)'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWorksheetMode((m) => (m === 'student' ? 'teacher' : 'student'))}
                  className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-xs font-bold"
                >
                  Đổi sang {worksheetMode === 'student' ? 'Bản Giáo Viên' : 'Bản Học Sinh'}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPrintWorksheet(exportSourceItems, worksheetMode, exportTitle)}
                  className="px-3 py-1 bg-amber-400 hover:bg-amber-300 text-[#004488] rounded-lg text-xs font-extrabold"
                >
                  Tải / In PDF
                </button>
                <button onClick={() => setWorksheetPreviewOpen(false)} className="p-1 hover:bg-white/15 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <iframe
              title="Xem trước phiếu in SAT"
              srcDoc={buildWorksheetHtml(exportSourceItems, worksheetMode, exportTitle)}
              className="w-full flex-1 min-h-[70vh] bg-white border-0"
            />
          </div>
        </div>
      )}

      {/* FEATURE 6: DICTATION / SPELLING PRACTICE MODAL (LUYỆN NGHE – GÕ CHÍNH TẢ) */}
      {dictationOpen && dictationState.items.length > 0 && (() => {
        const curItem = dictationState.items[dictationState.index];
        const total = dictationState.items.length;
        const maskedHint = curItem
          ? curItem.word
              .split(' ')
              .map((part) => (part.length <= 2 ? part : part[0] + ' _ '.repeat(part.length - 2) + part[part.length - 1]))
              .join('   ')
          : '';

        return (
          <div className="fixed inset-0 z-[105] bg-slate-900/90 flex items-center justify-center p-4 backdrop-blur-sm font-sans">
            <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col">
              <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
                <h3 className="font-bold text-sm sm:text-base flex items-center">
                  <Headphones className="w-5 h-5 mr-2 text-amber-300" /> {dictationState.title}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSpeechRate}
                    className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded-full text-xs font-extrabold text-amber-200"
                    title="Chỉnh tốc độ đọc"
                  >
                    {speechRate}x
                  </button>
                  <button onClick={() => setDictationOpen(false)} className="p-1 hover:bg-white/15 rounded-full">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {!dictationState.isFinished && curItem ? (
                  <>
                    <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                      <span>Từ {dictationState.index + 1}/{total}</span>
                      <span className="text-emerald-600">Đúng: {dictationState.score}</span>
                    </div>

                    <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 text-center space-y-3">
                      <button
                        type="button"
                        onClick={() => playAudio(curItem.word)}
                        className="w-16 h-16 rounded-full bg-[#004488] hover:bg-blue-800 text-amber-300 flex items-center justify-center mx-auto shadow-lg transition transform active:scale-95"
                        title="Nghe lại phát âm"
                      >
                        <Volume2 className="w-8 h-8" />
                      </button>
                      <p className="text-xs font-bold uppercase text-slate-500">
                        {curItem.type} • Nhấn loa để nghe lại ({speechRate}x)
                      </p>
                      <p className="text-xl font-serif font-bold text-[#004488]">"{curItem.vietnamese}"</p>
                      {curItem.meaning_en && (
                        <p className="text-xs text-slate-500 italic">{curItem.meaning_en}</p>
                      )}
                      {dictationState.showHint && (
                        <p className="font-mono text-sm font-extrabold tracking-widest text-amber-700 bg-amber-100 inline-block px-3 py-1 rounded-lg">
                          {maskedHint}
                        </p>
                      )}
                    </div>

                    <form onSubmit={handleCheckDictation} className="space-y-3">
                      <div className="relative">
                        <Keyboard className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          autoFocus
                          value={dictationState.input}
                          onChange={(e) =>
                            setDictationState((prev) => ({ ...prev, input: e.target.value, status: prev.status === 'incorrect' ? null : prev.status }))
                          }
                          disabled={dictationState.status === 'correct'}
                          placeholder="Gõ chính xác từ tiếng Anh bạn nghe được..."
                          className="w-full pl-10 pr-4 py-3 text-base font-bold border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none"
                        />
                      </div>

                      {dictationState.status === 'correct' && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center justify-between">
                          <span className="flex items-center">
                            <CheckCircle className="w-5 h-5 mr-2 text-emerald-600" />
                            Chính xác: "{curItem.word}" ({curItem.phonetic})!{' '}
                            {!dictationState.revealedAnswer ? `+${XP_REWARDS.DICTATION_CORRECT} XP` : '(Luyện gõ lại)'}
                          </span>
                        </div>
                      )}

                      {dictationState.status === 'incorrect' && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
                          Chưa đúng chính tả. Bạn hãy nghe lại chậm hơn (0.75x) hoặc bấm "Gợi ý chữ cái" nhé!
                        </div>
                      )}

                      <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setDictationState((prev) => ({ ...prev, showHint: true }))}
                            className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-xl"
                          >
                            Gợi ý chữ cái
                          </button>
                          {dictationState.status !== 'correct' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDictationState((prev) => ({
                                  ...prev,
                                  input: curItem.word,
                                  showHint: true,
                                  revealedAnswer: true
                                }))
                              }
                              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold rounded-xl"
                            >
                              Xem đáp án
                            </button>
                          )}
                        </div>

                        {dictationState.status !== 'correct' ? (
                          <button
                            type="submit"
                            className="px-5 py-2.5 bg-[#004488] hover:bg-blue-800 text-white text-xs font-extrabold uppercase rounded-xl"
                          >
                            Kiểm tra
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const nextIdx = dictationState.index + 1;
                              if (nextIdx >= total) {
                                setDictationState((prev) => ({ ...prev, isFinished: true }));
                              } else {
                                setDictationState((prev) => ({
                                  ...prev,
                                  index: nextIdx,
                                  input: '',
                                  status: null,
                                  showHint: false,
                                  revealedAnswer: false
                                }));
                                setTimeout(() => playAudio(dictationState.items[nextIdx].word), 200);
                              }
                            }}
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold uppercase rounded-xl flex items-center"
                          >
                            {dictationState.index + 1 >= total ? 'Xem kết quả' : 'Từ tiếp theo'}
                            <ChevronRight className="w-4 h-4 ml-1" />
                          </button>
                        )}
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="text-center py-6 space-y-4">
                    <Trophy className="w-16 h-16 text-amber-500 mx-auto" />
                    <h2 className="text-2xl font-extrabold text-[#004488]">Hoàn thành Luyện Nghe & Gõ!</h2>
                    <p className="text-slate-600">
                      Bạn gõ đúng chính tả <strong className="text-emerald-600">{dictationState.score}/{total}</strong> từ.
                    </p>
                    <button
                      type="button"
                      onClick={() => setDictationOpen(false)}
                      className="px-7 py-2.5 bg-[#004488] hover:bg-blue-800 text-white font-bold text-sm rounded-xl"
                    >
                      Đóng
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* SPEED REVIEW MODAL */}
      {speedReviewMode && (
        <div className="fixed inset-0 z-[100] bg-slate-900/95 flex items-center justify-center p-4 font-sans">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col">
            <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center text-sm sm:text-base">
                <Timer className="w-5 h-5 mr-2 text-amber-300" /> Thử Thách Tốc Độ
              </h3>
              <div className="flex items-center space-x-4">
                <div className="flex items-center">
                  <Clock className="w-4 h-4 mr-1 text-amber-400" />
                  <span className="font-mono font-bold text-lg">{speedReviewData.timeLeft}s</span>
                </div>
                <button onClick={() => setSpeedReviewMode(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-7 flex flex-col items-center justify-center min-h-[340px]">
              {!speedReviewData.isFinished ? (
                <>
                  <div className="mb-6 text-center">
                    <p className="text-slate-400 text-xs uppercase font-bold mb-1">
                      Câu {speedReviewData.currentIndex + 1}/{speedReviewData.questions.length}
                    </p>
                    <h2 className="text-4xl font-bold font-serif text-[#004488]">
                      {speedReviewData.questions[speedReviewData.currentIndex]?.word}
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                    {speedReviewData.questions[speedReviewData.currentIndex]?.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSpeedAnswer(opt)}
                        className="p-3.5 rounded-xl border-2 border-slate-200 hover:border-[#004488] hover:bg-blue-50 text-left text-sm font-semibold text-slate-700 transition"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center space-y-4">
                  <Trophy className="w-16 h-16 text-amber-500 mx-auto" />
                  <h2 className="text-2xl font-extrabold text-[#004488]">Hoàn Thành Thử Thách!</h2>
                  <p className="text-slate-600">
                    Bạn trả lời đúng <strong className="text-emerald-600">{speedReviewData.score}/{speedReviewData.questions.length}</strong> câu.
                  </p>
                  <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4">
                    <p className="text-xs font-bold uppercase text-slate-500 mb-1">Phần thưởng</p>
                    <p className="text-3xl font-extrabold text-orange-600">
                      +{speedReviewData.score * XP_REWARDS.SPEED_REVIEW_CORRECT} XP
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (speedReviewData.score > 0) {
                        addXP(speedReviewData.score * XP_REWARDS.SPEED_REVIEW_CORRECT);
                      }
                      setSpeedReviewMode(false);
                    }}
                    className="px-8 py-3 bg-[#004488] hover:bg-blue-800 text-white font-bold rounded-xl transition"
                  >
                    Nhận thưởng & Đóng
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FEATURE 1.2: MINI-TEST TỔNG HỢP MODAL */}
      {miniTestOpen && miniTestState.questions.length > 0 && (() => {
        const totalQ = miniTestState.questions.length;
        const curQ = miniTestState.questions[miniTestState.currentIndex];
        const chosen = miniTestState.answers[miniTestState.currentIndex];
        const correctTotal = miniTestState.questions.reduce((acc, q, idx) => {
          const ans = miniTestState.answers[idx];
          return acc + (ans && ans.trim().toLowerCase() === q.answer.trim().toLowerCase() ? 1 : 0);
        }, 0);

        return (
          <div className="fixed inset-0 z-[105] bg-slate-900/90 flex items-center justify-center p-4 backdrop-blur-sm font-sans">
            <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-4 bg-[#004488] text-white flex justify-between items-center">
                <h3 className="font-bold text-sm sm:text-base flex items-center">
                  <ClipboardCheck className="w-5 h-5 mr-2 text-amber-300" />
                  Mini-Test Tổng Hợp Digital SAT
                </h3>
                <button onClick={() => setMiniTestOpen(false)} className="p-1 hover:bg-white/15 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto flex-1">
                {!miniTestState.isFinished && curQ ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="px-2.5 py-1 rounded-full bg-blue-50 text-[#004488]">
                        {curQ.typeLabel}
                      </span>
                      <span className="text-slate-500">
                        Câu {miniTestState.currentIndex + 1}/{totalQ}
                      </span>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-[#004488] to-amber-400 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${((miniTestState.currentIndex + 1) / totalQ) * 100}%` }}
                      ></div>
                    </div>

                    <p className="text-base sm:text-lg font-serif font-bold text-slate-800 bg-slate-50 p-4 rounded-xl border-l-4 border-[#004488]">
                      {curQ.prompt}
                    </p>

                    <div className="grid grid-cols-1 gap-2.5">
                      {curQ.options.map((opt, oIdx) => {
                        const isCorrect = opt.trim().toLowerCase() === curQ.answer.trim().toLowerCase();
                        const isPicked = chosen === opt;
                        let btnClass = 'border-slate-200 hover:border-[#004488] hover:bg-blue-50 text-slate-700';
                        if (chosen) {
                          if (isCorrect) btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold';
                          else if (isPicked) btnClass = 'border-rose-400 bg-rose-50 text-rose-800';
                          else btnClass = 'border-slate-100 text-slate-400 opacity-75';
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={!!chosen}
                            onClick={() => handleMiniTestAnswer(opt)}
                            className={`p-3.5 rounded-xl border-2 text-left text-sm transition flex justify-between items-center gap-2 ${btnClass}`}
                          >
                            <span>
                              <strong className="mr-2 text-[#004488]">{['A', 'B', 'C', 'D'][oIdx]}.</strong>
                              {opt}
                            </span>
                            {chosen && isCorrect && <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />}
                            {chosen && isPicked && !isCorrect && <XCircle className="w-5 h-5 text-rose-500 flex-shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {chosen && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-slate-700">
                        <strong className="text-[#004488]">Giải thích:</strong> {curQ.explanation}
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        disabled={!chosen}
                        onClick={() => {
                          if (miniTestState.currentIndex + 1 >= totalQ) {
                            setMiniTestState((prev) => ({ ...prev, isFinished: true }));
                          } else {
                            setMiniTestState((prev) => ({ ...prev, currentIndex: prev.currentIndex + 1 }));
                          }
                        }}
                        className="px-5 py-2.5 bg-[#004488] hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-extrabold uppercase rounded-xl flex items-center"
                      >
                        {miniTestState.currentIndex + 1 >= totalQ ? 'Xem kết quả' : 'Câu tiếp theo'}
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 space-y-4">
                    <Trophy className="w-16 h-16 text-amber-500 mx-auto" />
                    <h2 className="text-2xl font-extrabold text-[#004488]">Hoàn thành Mini-Test!</h2>
                    <p className="text-slate-600">
                      Bạn trả lời đúng <strong className="text-emerald-600">{correctTotal}/{totalQ}</strong> câu.
                    </p>
                    <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 inline-block min-w-[200px]">
                      <p className="text-xs font-bold uppercase text-slate-500 mb-1">Phần thưởng</p>
                      <p className="text-3xl font-extrabold text-[#004488]">
                        +{correctTotal * XP_REWARDS.MINITEST_PER_CORRECT} XP
                      </p>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!miniTestState.xpClaimed) {
                            if (correctTotal > 0) {
                              addXP(correctTotal * XP_REWARDS.MINITEST_PER_CORRECT);
                            }
                            updateDailyStat((prev) => {
                              const prevParts = String(prev.miniTestBest || '').split('/').map(Number);
                              const prevPct =
                                prevParts.length === 2 && prevParts[1] > 0 ? prevParts[0] / prevParts[1] : -1;
                              const curPct = totalQ > 0 ? correctTotal / totalQ : 0;
                              return {
                                miniTestBest: curPct >= prevPct ? `${correctTotal}/${totalQ}` : prev.miniTestBest
                              };
                            });
                            setMiniTestState((prev) => ({ ...prev, xpClaimed: true }));
                          }
                          setMiniTestOpen(false);
                        }}
                        className="px-8 py-3 bg-[#004488] hover:bg-blue-800 text-white font-bold rounded-xl transition"
                      >
                        Nhận thưởng & Đóng
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* FLASHCARDS MODAL (TÍCH HỢP SRS + TỐC ĐỘ ĐỌC 0.75X / 1.0X + VUỐT CHẠM & PHÍM TẮT) */}
      {showFlashcards && activeFlashcardDeck.length > 0 && (() => {
        const safeIdx = Math.min(currentCardIndex, activeFlashcardDeck.length - 1);
        const card = activeFlashcardDeck[safeIdx] || activeFlashcardDeck[0];
        const cardSrs = wordMastery[card.word.toLowerCase()];
        return (
          <div className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm font-sans">
            <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b flex flex-wrap justify-between items-center gap-2 bg-slate-50">
                <h3 className="font-bold text-[#004488] text-sm flex items-center">
                  <Layers className="w-4 h-4 mr-2" /> Flashcard ({safeIdx + 1}/{activeFlashcardDeck.length})
                </h3>
                <div className="flex items-center gap-2">
                  {srsHardWords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFlashcardOnlyHard((prev) => !prev);
                        setCurrentCardIndex(0);
                        setIsFlipped(false);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                        flashcardOnlyHard
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                      }`}
                    >
                      {flashcardOnlyHard ? `Đang lọc Hay quên (${srsHardWords.length})` : `Chỉ ôn Hay quên (${srsHardWords.length})`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleSpeechRate}
                    className="px-2 py-1 bg-blue-50 text-[#004488] rounded-full text-[11px] font-extrabold"
                  >
                    {speechRate}x
                  </button>
                  <button onClick={() => setShowFlashcards(false)} className="p-1.5 hover:bg-slate-200 rounded-full">
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                </div>
              </div>

              <div
                className="p-6 cursor-pointer select-none"
                onClick={() => handleFlipFlashcard(card.word)}
                onTouchStart={(e) => {
                  flashcardTouchStartXRef.current = e.touches?.[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  const startX = flashcardTouchStartXRef.current;
                  const endX = e.changedTouches?.[0]?.clientX;
                  flashcardTouchStartXRef.current = null;
                  if (startX == null || endX == null) return;
                  const dx = endX - startX;
                  if (Math.abs(dx) > 55) {
                    if (dx < 0 && safeIdx < activeFlashcardDeck.length - 1) {
                      setCurrentCardIndex((c) => Math.min(activeFlashcardDeck.length - 1, c + 1));
                      setIsFlipped(false);
                    } else if (dx > 0 && safeIdx > 0) {
                      setCurrentCardIndex((c) => Math.max(0, c - 1));
                      setIsFlipped(false);
                    }
                  }
                }}
              >
                {!isFlipped ? (
                  <div className="h-64 bg-gradient-to-br from-[#004488] to-[#002d5c] rounded-2xl flex flex-col items-center justify-center text-white p-6 shadow-lg">
                    <h2 className="text-4xl md:text-5xl font-bold font-serif mb-3 text-center">{card.word}</h2>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playAudio(card.word);
                      }}
                      className="flex items-center space-x-2 bg-white/15 px-4 py-1.5 rounded-full hover:bg-white/25 transition"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span className="font-serif italic text-base">{card.phonetic}</span>
                    </button>
                    <p className="mt-8 text-xs text-slate-300 uppercase tracking-widest text-center">
                      Nhấn / Space để lật • Vuốt hoặc ← → chuyển thẻ
                    </p>
                  </div>
                ) : (
                  <div className="h-64 bg-white border-4 border-[#004488] rounded-2xl flex flex-col items-center justify-center text-center p-6 shadow-lg">
                    <span className="text-xs font-bold uppercase text-amber-600 mb-1">{card.type}</span>
                    <h3 className="text-2xl font-bold font-serif text-[#004488] mb-2">{card.vietnamese}</h3>
                    <p className="text-xs text-slate-500 italic mb-3 line-clamp-2">{card.origin}</p>
                    <div className="w-10 h-1 bg-amber-400 mb-3 rounded-full"></div>
                    <p className="text-xs sm:text-sm text-slate-600 font-serif italic line-clamp-3">
                      {card.examples?.[0]?.text || card.blurb}
                    </p>
                  </div>
                )}
              </div>

              {/* Đánh giá SRS ngay trong Flashcard */}
              <div className="px-6 pb-3 flex items-center justify-center gap-2">
                {Object.values(SRS_LEVELS).map((lvl) => {
                  const active = cardSrs === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setWordSrsStatus(card.word, lvl.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1 ${
                        active ? lvl.pillActive : `${lvl.lightBadge} hover:opacity-90`
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      {lvl.label}
                    </button>
                  );
                })}
              </div>

              <div className="p-4 bg-slate-50 border-t flex justify-between items-center">
                <button
                  disabled={safeIdx === 0}
                  onClick={() => {
                    setCurrentCardIndex((c) => Math.max(0, c - 1));
                    setIsFlipped(false);
                  }}
                  className="p-2.5 rounded-full bg-white border hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-5 h-5 text-[#004488]" />
                </button>
                <span className="text-xs font-semibold text-slate-500">
                  {isFlipped ? 'Mặt sau (Nghĩa)' : 'Mặt trước (Từ vựng)'}
                </span>
                <button
                  disabled={safeIdx >= activeFlashcardDeck.length - 1}
                  onClick={() => {
                    setCurrentCardIndex((c) => Math.min(activeFlashcardDeck.length - 1, c + 1));
                    setIsFlipped(false);
                  }}
                  className="p-2.5 rounded-full bg-white border hover:bg-slate-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-5 h-5 text-[#004488]" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* IN-APP BROWSER WARNING BANNER (ZALO / MESSENGER / FACEBOOK) */}
      {/* IN-APP BROWSER WARNING BANNER (ZALO / MESSENGER / FACEBOOK) */}
      {isInAppBrowser && !dismissInAppBanner && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-sans text-amber-950 flex items-center justify-between gap-2">
          <p className="leading-snug">
            <strong className="text-[#004488]">Mẹo dùng mượt trên điện thoại:</strong> Bạn đang mở trong Zalo/Messenger. Hãy bấm dấu <strong>⋯</strong> góc trên phải → chọn <strong>Mở bằng Safari / Chrome</strong> để tải Excel, in PDF và nghe phát âm ổn định nhất!
          </p>
          <button
            type="button"
            onClick={() => setDismissInAppBanner(true)}
            className="p-1 text-amber-700 hover:bg-amber-200/60 rounded flex-shrink-0"
            title="Ẩn thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BANNER TỰ ĐỘNG NHẮC CÁCH 2 KHI HẠN MỨC CHUNG QUÁ TẢI */}
      {quotaLimitHit && !customApiKey && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5 text-xs font-sans text-rose-950 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 leading-snug">
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>
              <strong>Hạn mức AI dùng chung đang quá tải!</strong> Đăng nhập Gemini cá nhân rồi bấm <strong>"Dùng thử Gemini Canvas"</strong> (góc dưới phải) để chạy bằng tài khoản riêng của bạn.
            </span>
          </p>
          <button
            type="button"
            onClick={() => setShowCanvasGuide(true)}
            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-lg text-[11px] flex-shrink-0 transition"
          >
            Xem cách bật (3 bước)
          </button>
        </div>
      )}

      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-white border-b-4 border-gold shadow-sm">
        <div className="container mx-auto px-4 py-2.5 flex justify-between items-center">
          <div
            className="flex items-center space-x-3 cursor-pointer"
            onClick={() => {
              setResultsList([]);
              setActiveResultIndex(0);
              setActiveTab('study');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <div className="rounded-full overflow-hidden border-2 border-[#004488] w-11 h-11 md:w-12 md:h-12 bg-white flex items-center justify-center logo-glow flex-shrink-0">
              <img
                src="https://d21acfi38wn3iy.cloudfront.net/resource/documents/9d2dd8b7-2de4-4dea-9c36-f8a2abc3dece/1761724790727-anh-group-fb-png.png"
                alt="SAT Thủ Khoa Đức An"
                className="w-full h-full object-cover"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            </div>
            <div>
              <h1 className="text-base sm:text-lg md:text-xl font-bold text-[#004488] uppercase tracking-wide leading-tight">
                SAT Thủ Khoa Đức An
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[#004488] text-[10px] sm:text-[11px] font-sans font-extrabold tracking-wide">
                  <Trophy className="w-3 h-3 mr-1 text-amber-600" /> 20 điểm 1600 SAT
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3 font-sans">
            <div
              className="flex items-center px-2.5 py-1 bg-orange-50 text-orange-600 rounded-full border border-orange-200 text-xs font-bold"
              title="Chuỗi ngày học liên tiếp"
            >
              <Flame className={`w-4 h-4 mr-1 ${streak > 0 ? 'fill-orange-500' : 'text-slate-300'}`} />
              <span>{streak}</span>
            </div>

            <div className="hidden sm:flex items-center px-2.5 py-1 bg-blue-50 text-[#004488] rounded-full border border-blue-200 text-xs font-bold">
              <Star className="w-3.5 h-3.5 mr-1 text-amber-500 fill-amber-500" />
              <span>{xp.toLocaleString()} XP</span>
            </div>

            <button
              onClick={() => setShowCanvasGuide(true)}
              title="Hướng dẫn chạy bằng tài khoản Gemini riêng của học sinh (không tính vào tổng lớp)"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-bold transition bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden md:inline">Gemini riêng</span>
            </button>

            <button
              onClick={() => setShowReportModal(true)}
              title="Xuất Phiếu Báo Cáo học tập nộp vào nhóm Zalo lớp"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-bold transition bg-amber-50 border-amber-300 text-[#004488] hover:bg-amber-100"
            >
              <Award className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">Báo cáo</span>
            </button>

            <button
              onClick={() => setShowSettingsModal(true)}
              title="Cài đặt, sao lưu tiến độ JSON & mở mã bài tập"
              className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-full border border-slate-200 transition"
            >
              <Settings className="w-4 h-4" />
            </button>

            <a
              href="/student"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:flex items-center space-x-1.5 bg-[#004488] text-white px-4 py-2 rounded-full text-xs font-bold shadow-sm hover:bg-amber-400 hover:text-[#004488] transition"
            >
              <span>Website Chính Thức</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="container mx-auto px-4 py-6 pb-24 lg:pb-10">
        {/* DESKTOP 12-COL GRID */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-7">
          <div className="lg:col-span-4 space-y-6">
            {renderSearchSection()}
            {renderHistorySection()}
            {renderProfileSection()}
          </div>
          <div className="lg:col-span-8">
            {renderResultSection()}
          </div>
        </div>

        {/* MOBILE TABS */}
        <div className="lg:hidden block space-y-5">
          {activeTab === 'study' && (
            <>
              {renderSearchSection()}
              {renderResultSection()}
            </>
          )}
          {activeTab === 'stats' && renderProfileSection()}
          {activeTab === 'library' && renderHistorySection()}
        </div>
      </main>

      {/* MOBILE BOTTOM NAVIGATION */}
      <div className="lg:hidden fixed bottom-0 left-0 w-full bg-white border-t border-slate-200 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] z-40 flex justify-around items-center px-2 py-2 font-sans">
        <button
          onClick={() => {
            setActiveTab('study');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl flex-1 transition ${
            activeTab === 'study' ? 'text-[#004488] bg-blue-50' : 'text-slate-400'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] font-bold uppercase">Học tập</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('stats');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl flex-1 transition ${
            activeTab === 'stats' ? 'text-[#004488] bg-blue-50' : 'text-slate-400'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] font-bold uppercase">Thành tích</span>
        </button>
        <button
          onClick={() => {
            setActiveTab('library');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl flex-1 transition ${
            activeTab === 'library' ? 'text-[#004488] bg-blue-50' : 'text-slate-400'
          }`}
        >
          <Book className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] font-bold uppercase">Kho từ</span>
        </button>
      </div>

      {/* FLOATING SOCIAL BUTTONS */}
      {/* FLOATING QUICK ACTION BUTTONS */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 flex flex-col space-y-2.5 z-30 font-sans">
        <button
          type="button"
          onClick={() => setShowReportModal(true)}
          className="w-11 h-11 bg-[#004488] hover:bg-blue-800 rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition border-2 border-amber-300"
          title="Xuất Phiếu Báo Cáo Nộp Bài"
        >
          <Award className="w-5 h-5 text-amber-300" />
        </button>
        <a
          href="https://SATFelis.Izteach.vn"
          target="_blank"
          rel="noopener noreferrer"
          className="w-11 h-11 bg-amber-400 hover:bg-amber-300 rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition"
          title="Website Chính Thức SAT Thủ Khoa Đức An"
        >
          <ExternalLink className="w-5 h-5 text-[#004488]" />
        </a>
      </div>
    </div>
  );
};

// --- ROOT DEFAULT EXPORT ---
const App = ({ studentName = "" }) => (
  <ErrorBoundary>
    <SATVocabularyToolCore studentName={studentName} />
  </ErrorBoundary>
);

export default App;