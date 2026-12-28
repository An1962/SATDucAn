'use client';

import { useEffect, useRef, useState } from 'react';

interface VocabQuiz {
  level: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
}

interface VocabExample {
  type: string;
  source: string;
  text: string;
}

interface VocabEntry {
  mastered?: boolean;
  word: string;
  phonetic: string;
  audioUrl?: string;
  type: string;
  vietnamese: string;
  origin: string;
  blurb: string;
  synonyms: string[];
  antonyms: string[];
  examples: VocabExample[];
  quizzes: VocabQuiz[];
  suggestions: string[];
  sourceMode: 'free' | 'gemini_byok';
}

const DAILY_WORDS = [
  'Serendipity',
  'Ephemeral',
  'Ubiquitous',
  'Pragmatic',
  'Magnanimous',
  'Esoteric',
  'Cacophony',
  'Ennui',
  'Languid',
  'Fastidious',
  'Alacrity',
  'Benevolent',
  'Gregarious',
  'Iconoclast',
  'Docile',
  'Disparate',
  'Chicanery',
];

const QUOTES = [
  { text: 'The roots of education are bitter, but the fruit is sweet.', author: 'Aristotle' },
  { text: 'Education is the passport to the future.', author: 'Malcolm X' },
  { text: 'Thiên tài chỉ là 1% cảm hứng, 99% là mồ hôi.', author: 'Thomas Edison' },
  { text: 'Sự học như con thuyền đi trên dòng nước ngược, không tiến ắt phải lùi.', author: 'Cổ nhân' },
  { text: "Don't let what you cannot do interfere with what you can do.", author: 'John Wooden' },
];

const CORE_SAT_WORDS: Array<{
  word: string;
  phonetic: string;
  type: string;
  vietnamese: string;
  synonyms: string[];
  example: string;
}> = [
  {
    word: 'abundant',
    phonetic: '/əˈbʌndənt/',
    type: 'adj.',
    vietnamese: 'dồi dào, phong phú',
    synonyms: ['plentiful', 'ample', 'copious'],
    example: 'Evidence is abundant in the earlier records.',
  },
  {
    word: 'ambiguous',
    phonetic: '/æmˈbɪɡjuəs/',
    type: 'adj.',
    vietnamese: 'mơ hồ, có nhiều cách hiểu',
    synonyms: ['unclear', 'vague', 'equivocal'],
    example: 'The ambiguous wording led to two interpretations.',
  },
  {
    word: 'mitigate',
    phonetic: '/ˈmɪtɪɡeɪt/',
    type: 'v.',
    vietnamese: 'giảm nhẹ, làm dịu bớt',
    synonyms: ['alleviate', 'ease', 'lessen'],
    example: 'Trees help mitigate the effects of extreme heat.',
  },
  {
    word: 'corroborate',
    phonetic: '/kəˈrɒbəreɪt/',
    type: 'v.',
    vietnamese: 'củng cố bằng chứng, xác nhận',
    synonyms: ['confirm', 'substantiate', 'verify'],
    example: 'Two witnesses corroborate the account.',
  },
  {
    word: 'inherent',
    phonetic: '/ɪnˈhɪərənt/',
    type: 'adj.',
    vietnamese: 'vốn có, cố hữu',
    synonyms: ['intrinsic', 'innate', 'built-in'],
    example: 'The method has an inherent limitation.',
  },
  {
    word: 'scrutinize',
    phonetic: '/ˈskruːtɪnaɪz/',
    type: 'v.',
    vietnamese: 'xem xét kỹ lưỡng',
    synonyms: ['inspect', 'examine', 'analyze'],
    example: 'Readers should scrutinize the primary sources.',
  },
  {
    word: 'plausible',
    phonetic: '/ˈplɔːzəbəl/',
    type: 'adj.',
    vietnamese: 'có vẻ hợp lý, đáng tin',
    synonyms: ['credible', 'convincing', 'believable'],
    example: 'The study offers a plausible explanation.',
  },
  {
    word: 'elusive',
    phonetic: '/ɪˈluːsɪv/',
    type: 'adj.',
    vietnamese: 'khó nắm bắt, hay lảng tránh',
    synonyms: ['evasive', 'intangible', 'subtle'],
    example: 'A definitive answer remains elusive.',
  },
];

const DAILY_GOAL = 5;

const RANKS = [
  { level: 1, title: 'Học Viên Mới' },
  { level: 5, title: 'Sĩ Tử Chăm Chỉ' },
  { level: 10, title: 'Chiến Binh SAT' },
  { level: 20, title: 'Cao Thủ Từ Vựng' },
  { level: 50, title: 'SAT Thủ Khoa' },
];

const XP_REWARDS = {
  SEARCH: 15,
  QUIZ_EASY: 10,
  QUIZ_MEDIUM: 20,
  QUIZ_HARD: 30,
  DAILY_GOAL_MET: 100,
  DAILY_LOGIN: 50,
  SPEED_REVIEW_CORRECT: 20,
};

function buildFreeQuiz(word: string, meaning: string, synonyms: string[], example: string): VocabQuiz[] {
  const quizzes: VocabQuiz[] = [];
  if (synonyms.length > 0) {
    const distractors = CORE_SAT_WORDS.map((c) => c.word)
      .filter((w) => w.toLowerCase() !== word.toLowerCase() && !synonyms.includes(w))
      .slice(0, 3);
    const options = [synonyms[0], ...distractors].sort(() => Math.random() - 0.5);
    quizzes.push({
      level: 'Dễ',
      question: `Which word is closest in meaning (synonym) to "${word}"?`,
      options,
      answer: synonyms[0],
      explanation: `"${word}" (${meaning}) đồng nghĩa gần nhất với "${synonyms[0]}".`,
    });
  }
  if (example && example.toLowerCase().includes(word.toLowerCase())) {
    const masked = example.replace(new RegExp(word, 'gi'), '_____');
    const distractors = CORE_SAT_WORDS.map((c) => c.word)
      .filter((w) => w.toLowerCase() !== word.toLowerCase())
      .slice(0, 3);
    const options = [word, ...distractors].sort(() => Math.random() - 0.5);
    quizzes.push({
      level: 'Trung bình',
      question: `Fill in the blank: "${masked}"`,
      options,
      answer: word,
      explanation: `Đáp án đúng là "${word}" (${meaning}). Câu hoàn chỉnh: "${example}"`,
    });
  }
  return quizzes;
}

export default function Vocab({ user }: { user: string }) {
  const storagePrefix = `sat_vocab_${user}_`;

  const [inputWord, setInputWord] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VocabEntry | null>(null);
  const [history, setHistory] = useState<VocabEntry[]>([]);

  // Optional personal Gemini API key (stored ONLY in student's own browser localStorage)
  const [personalGeminiKey, setPersonalGeminiKey] = useState('');
  const [usePersonalAI, setUsePersonalAI] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');

  // Quiz
  const [quizMode, setQuizMode] = useState(false);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizStatus, setQuizStatus] = useState<Record<number, 'correct' | 'incorrect'>>({});

  // Progress & Gamification
  const [streak, setStreak] = useState(1);
  const [wordsToday, setWordsToday] = useState(0);
  const [dailyWord, setDailyWord] = useState(DAILY_WORDS[0]);
  const [dailyQuote, setDailyQuote] = useState(QUOTES[0]);
  const [weeklyActivity, setWeeklyActivity] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [xp, setXP] = useState(0);
  const [level, setLevel] = useState(1);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' } | null>(
    null,
  );
  const [showDailyBonus, setShowDailyBonus] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);

  // Flashcards & Speed Review
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [speedReviewMode, setSpeedReviewMode] = useState(false);
  const [speedData, setSpeedData] = useState<{
    questions: Array<{ word: string; correct: string; options: string[] }>;
    currentIndex: number;
    score: number;
    timeLeft: number;
    isActive: boolean;
    isFinished: boolean;
  }>({ questions: [], currentIndex: 0, score: 0, timeLeft: 30, isActive: false, isFinished: false });

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem(storagePrefix + 'history');
      if (savedHistory) {
        setHistory(JSON.parse(savedHistory));
      } else {
        // Seed initial core SAT words so Flashcard & Speed Review work right away
        const starter: VocabEntry[] = CORE_SAT_WORDS.map((c) => ({
          word: c.word,
          phonetic: c.phonetic,
          type: c.type,
          vietnamese: c.vietnamese,
          origin: 'SAT Core Academic Vocabulary',
          blurb: c.vietnamese,
          synonyms: c.synonyms,
          antonyms: [],
          examples: [{ type: 'SAT Context', source: 'SAT Core List', text: c.example }],
          quizzes: buildFreeQuiz(c.word, c.vietnamese, c.synonyms, c.example),
          suggestions: DAILY_WORDS.slice(0, 3),
          sourceMode: 'free',
        }));
        setHistory(starter);
      }

      const savedXP = parseInt(localStorage.getItem(storagePrefix + 'xp') || '0', 10);
      setXP(savedXP);
      setLevel(Math.floor(Math.sqrt(savedXP / 50)) + 1);

      const savedKey = localStorage.getItem(storagePrefix + 'gemini_key') || '';
      setPersonalGeminiKey(savedKey);
      setKeyDraft(savedKey);
      if (savedKey) setUsePersonalAI(true);

      const savedWeekly = localStorage.getItem(storagePrefix + 'weekly');
      if (savedWeekly) setWeeklyActivity(JSON.parse(savedWeekly));

      const lastVisit = localStorage.getItem(storagePrefix + 'last_visit');
      const savedStreak = parseInt(localStorage.getItem(storagePrefix + 'streak') || '0', 10);
      const savedToday = parseInt(localStorage.getItem(storagePrefix + 'today') || '0', 10);
      const todayStr = new Date().toDateString();
      const todayIdx = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

      if (lastVisit !== todayStr) {
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        const nextStreak = lastVisit === yest.toDateString() ? savedStreak + 1 : 1;
        setStreak(nextStreak);
        localStorage.setItem(storagePrefix + 'streak', String(nextStreak));
        localStorage.setItem(storagePrefix + 'today', '0');
        localStorage.setItem(storagePrefix + 'last_visit', todayStr);
        setWordsToday(0);
        setShowDailyBonus(true);
        setWeeklyActivity((prev) => {
          const next = [...prev];
          if (todayIdx >= 0 && todayIdx < 7) next[todayIdx] = true;
          localStorage.setItem(storagePrefix + 'weekly', JSON.stringify(next));
          return next;
        });
      } else {
        setStreak(savedStreak || 1);
        setWordsToday(savedToday);
      }
    } catch {
      // Ignore storage errors
    }

    const dayIdx = new Date().getDate() % DAILY_WORDS.length;
    setDailyWord(DAILY_WORDS[dayIdx]);
    setDailyQuote(QUOTES[dayIdx % QUOTES.length]);
  }, [storagePrefix]);

  // Speed Review Timer
  useEffect(() => {
    if (!speedReviewMode || !speedData.isActive) return;
    if (speedData.timeLeft <= 0) {
      setSpeedData((prev) => ({ ...prev, isActive: false, isFinished: true }));
      return;
    }
    const timer = setInterval(() => {
      setSpeedData((prev) => ({ ...prev, timeLeft: Math.max(0, prev.timeLeft - 1) }));
    }, 1000);
    return () => clearInterval(timer);
  }, [speedReviewMode, speedData.isActive, speedData.timeLeft]);

  function notify(message: string, type: 'success' | 'info' = 'success') {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  }

  function addXP(amount: number) {
    setXP((prev) => {
      const next = prev + amount;
      localStorage.setItem(storagePrefix + 'xp', String(next));
      const nextLvl = Math.floor(Math.sqrt(next / 50)) + 1;
      if (nextLvl > level) {
        setLevel(nextLvl);
        setShowLevelUp(true);
      }
      return next;
    });
    notify(`+${amount} XP`, 'success');
  }

  function playPronunciation(word: string, audioUrl?: string) {
    if (audioUrl) {
      try {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        audio.play().catch(() => speakFallback(word));
        return;
      } catch {
        // fallback below
      }
    }
    speakFallback(word);
  }

  function speakFallback(word: string) {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(word);
      utt.lang = 'en-US';
      utt.rate = 0.92;
      window.speechSynthesis.speak(utt);
    }
  }

  const [syncText, syncMessage] = useState('Đang đồng bộ…');
  const chain = useRef(Promise.resolve());
  const syncRef = useRef<(entry?: VocabEntry, remove?: boolean) => void>(() => {});
  useEffect(() => {
    let live = true;
    const endpoint = '/api/vocabulary/history',
      key = storagePrefix + 'history',
      flag = key + '_migrated',
      pending = key + '_pending';
    function queue(entry?: VocabEntry, remove = false) {
      if (entry) {
        try {
          const jobs = JSON.parse(localStorage.getItem(pending) || '[]');
          jobs.push({ entry, remove });
          localStorage.setItem(pending, JSON.stringify(jobs));
        } catch {
          syncMessage('Bộ nhớ trình duyệt không sẵn sàng');
          return;
        }
      }
      chain.current = chain.current.then(async () => {
        if (!live) return;
        try {
          const cache = JSON.parse(localStorage.getItem(key) || '[]') as VocabEntry[];
          const jobs = JSON.parse(localStorage.getItem(pending) || '[]') as {
            entry: VocabEntry;
            remove: boolean;
          }[];

          async function request(url: string, init?: RequestInit) {
            const r = await fetch(url, init);
            if (!r.ok) throw Error();
            return r;
          }
          if (!localStorage.getItem(flag)) {
            if (cache.length)
              await request(endpoint, {
                method: 'POST',
                body: JSON.stringify({ entries: cache.slice(0, 60).reverse(), migrate: true }),
              });
            localStorage.setItem(flag, '1');
          }
          while (jobs.length) {
            const job = jobs[0];
            if (job.remove)
              await request(endpoint + '?word=' + encodeURIComponent(job.entry.word), { method: 'DELETE' });
            else await request(endpoint, { method: 'POST', body: JSON.stringify(job.entry) });
            jobs.shift();
            const latest = JSON.parse(localStorage.getItem(pending) || '[]');
            latest.shift();
            localStorage.setItem(pending, JSON.stringify(latest));
          }
          const remote = await (await request(endpoint)).json();
          if (!live || JSON.parse(localStorage.getItem(pending) || '[]').length) return;
          if (remote.length || cache.length || entry || localStorage.getItem(key)) {
            localStorage.setItem(key, JSON.stringify(remote));
            setHistory(remote);
          }
          syncMessage('Đã đồng bộ');
        } catch {
          if (live) syncMessage('Đang dùng bản lưu trên máy · Thử lại');
        }
      });
    }
    syncRef.current = queue;
    queue();
    const refresh = () => queue();
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      live = false;
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [storagePrefix]);
  function changeWord(item: VocabEntry, remove = false) {
    const entry = { ...item, mastered: !item.mastered };
    const next = remove
      ? history.filter((i) => i.word !== item.word)
      : history.map((i) => (i.word === item.word ? entry : i));
    setHistory(next);
    localStorage.setItem(storagePrefix + 'history', JSON.stringify(next));
    syncRef.current(entry, remove);
  }
  function saveHistoryEntry(entry: VocabEntry) {
    entry = {
      ...entry,
      mastered: history.find((h) => h.word.toLowerCase() === entry.word.toLowerCase())?.mastered,
    };
    syncRef.current(entry);
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.word.toLowerCase() !== entry.word.toLowerCase());
      const next = [entry, ...filtered];
      localStorage.setItem(storagePrefix + 'history', JSON.stringify(next));
      return next;
    });
    setWordsToday((prev) => {
      const next = prev + 1;
      localStorage.setItem(storagePrefix + 'today', String(next));
      if (next === DAILY_GOAL) {
        addXP(XP_REWARDS.DAILY_GOAL_MET);
        notify(`Hoàn thành mục tiêu ngày! +${XP_REWARDS.DAILY_GOAL_MET} XP`, 'success');
      }
      return next;
    });
    addXP(XP_REWARDS.SEARCH);
  }

  async function lookupWithPersonalGemini(
    word: string,
    key: string,
    audioUrl?: string,
  ): Promise<VocabEntry | null> {
    const prompt = `Bạn là chuyên gia luyện thi SAT (SAT Thủ Khoa). Từ cần giải thích: "${word}".
Trả về JSON thuần (không markdown):
{
  "word": "${word}", "phonetic": "/.../", "type": "adj.", "vietnamese": "...", "origin": "...",
  "blurb": "...", "synonyms": ["..."], "antonyms": ["..."],
  "examples": [{"type": "Classic Literature", "source": "...", "text": "..."}],
  "quizzes": [
    { "level": "Dễ", "question": "...", "options": ["A", "B", "C", "D"], "answer": "...", "explanation": "..." },
    { "level": "Trung bình", "question": "...", "options": ["A", "B", "C", "D"], "answer": "...", "explanation": "..." },
    { "level": "Khó", "question": "...", "options": ["A", "B", "C", "D"], "answer": "...", "explanation": "..." }
  ],
  "suggestions": ["...", "...", "..."]
}`;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        },
      );
      if (!res.ok) return null;
      const data = await res.json();
      let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      text = text
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const parsed = JSON.parse(text);
      return {
        word: parsed.word || word,
        phonetic: parsed.phonetic || '',
        audioUrl,
        type: parsed.type || '',
        vietnamese: parsed.vietnamese || '',
        origin: parsed.origin || '',
        blurb: parsed.blurb || '',
        synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms : [],
        antonyms: Array.isArray(parsed.antonyms) ? parsed.antonyms : [],
        examples: Array.isArray(parsed.examples) ? parsed.examples : [],
        quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
        sourceMode: 'gemini_byok',
      };
    } catch {
      return null;
    }
  }

  async function handleSearch(e?: React.FormEvent, overrideWord?: string) {
    if (e) e.preventDefault();
    const term = (overrideWord || inputWord)
      .replace(/[(\[].*?[)\]]/g, '')
      .trim()
      .toLowerCase();
    if (!term) return;
    if (overrideWord) setInputWord(term);

    setLoading(true);
    setResult(null);
    setQuizMode(false);
    setQuizStatus({});
    setCurrentQuizIndex(0);

    try {
      // 1. Always fetch free dictionary + pronunciation + WordHippo synonyms (0 AI token cost!)
      const freeRes = await fetch('/api/vocabulary?word=' + encodeURIComponent(term));
      const freeData = freeRes.ok ? await freeRes.json() : null;

      // 2. If student enabled their OWN personal Gemini API key, enrich directly from browser
      if (usePersonalAI && personalGeminiKey.trim()) {
        const aiEntry = await lookupWithPersonalGemini(term, personalGeminiKey.trim(), freeData?.audioUrl);
        if (aiEntry) {
          setResult(aiEntry);
          saveHistoryEntry(aiEntry);
          return;
        }
        notify('Gemini Key cá nhân chưa phản hồi — đang dùng nguồn Từ điển miễn phí.', 'info');
      }

      if (freeData && !freeData.error) {
        const examples: VocabExample[] = (freeData.examples || []).map((t: string) => ({
          type: 'Ngữ cảnh học thuật',
          source: 'Dictionary / Wiktionary',
          text: t,
        }));
        const entry: VocabEntry = {
          word: freeData.word || term,
          phonetic: freeData.phonetic || '',
          audioUrl: freeData.audioUrl || '',
          type: freeData.partOfSpeech || 'vocab',
          vietnamese: freeData.meaning || 'Chưa có nghĩa tiếng Việt — xem định nghĩa tiếng Anh bên dưới.',
          origin: freeData.origin || 'Nguồn miễn phí (Free Dictionary + Wiktionary + WordHippo)',
          blurb: freeData.englishDef || freeData.meaning || '',
          synonyms: freeData.synonyms || [],
          antonyms: freeData.antonyms || [],
          examples,
          quizzes: buildFreeQuiz(
            freeData.word || term,
            freeData.meaning || freeData.englishDef || '',
            freeData.synonyms || [],
            freeData.example || '',
          ),
          suggestions: DAILY_WORDS.filter((w) => w.toLowerCase() !== term).slice(0, 3),
          sourceMode: 'free',
        };
        setResult(entry);
        saveHistoryEntry(entry);
      } else {
        notify(freeData?.error || 'Không tìm thấy từ này. Hãy kiểm tra chính tả tiếng Anh.', 'info');
      }
    } catch {
      notify('Lỗi kết nối khi tra từ. Vui lòng thử lại.', 'info');
    } finally {
      setLoading(false);
    }
  }

  function handleQuizAnswer(option: string) {
    if (!result || quizStatus[currentQuizIndex] === 'correct') return;
    const q = result.quizzes[currentQuizIndex];
    if (!q) return;
    if (option.trim().toLowerCase() === q.answer.trim().toLowerCase()) {
      setQuizStatus((prev) => ({ ...prev, [currentQuizIndex]: 'correct' }));
      const reward =
        currentQuizIndex === 0
          ? XP_REWARDS.QUIZ_EASY
          : currentQuizIndex === 1
            ? XP_REWARDS.QUIZ_MEDIUM
            : XP_REWARDS.QUIZ_HARD;
      addXP(reward);
    } else {
      setQuizStatus((prev) => ({ ...prev, [currentQuizIndex]: 'incorrect' }));
      notify('Chưa chính xác — xem giải thích bên dưới nhé!', 'info');
    }
  }

  function startSpeedReview() {
    const valid = history.filter((item) => item.word && item.vietnamese);
    if (valid.length < 4) {
      notify('Cần ít nhất 4 từ vựng trong kho để mở Thử thách tốc độ!', 'info');
      return;
    }
    const qs: Array<{ word: string; correct: string; options: string[] }> = [];
    const used = new Set<number>();
    for (let i = 0; i < Math.min(5, valid.length); i++) {
      let idx = 0;
      let tries = 0;
      do {
        idx = Math.floor(Math.random() * valid.length);
        tries++;
      } while (used.has(idx) && tries < 25);
      used.add(idx);
      const target = valid[idx];
      const opts = [target.vietnamese];
      let oTries = 0;
      while (opts.length < 4 && oTries < 40) {
        const rand = valid[Math.floor(Math.random() * valid.length)].vietnamese;
        if (!opts.includes(rand)) opts.push(rand);
        oTries++;
      }
      qs.push({
        word: target.word,
        correct: target.vietnamese,
        options: opts.sort(() => Math.random() - 0.5),
      });
    }
    setSpeedData({
      questions: qs,
      currentIndex: 0,
      score: 0,
      timeLeft: 30,
      isActive: true,
      isFinished: false,
    });
    setSpeedReviewMode(true);
  }

  function handleSpeedAnswer(selected: string) {
    const q = speedData.questions[speedData.currentIndex];
    if (!q) return;
    const isCorrect = selected === q.correct;
    const nextIdx = speedData.currentIndex + 1;
    const done = nextIdx >= speedData.questions.length;
    setSpeedData((prev) => ({
      ...prev,
      score: prev.score + (isCorrect ? 1 : 0),
      currentIndex: nextIdx,
      isFinished: done,
      isActive: !done,
    }));
  }

  function exportToExcel() {
    if (!history.length) return;
    const headers = ['STT', 'Từ', 'Phiên âm', 'Loại từ', 'Nghĩa', 'Đồng nghĩa', 'Ví dụ'];
    const rows = history.map((item, idx) => {
      const clean = (t?: string) =>
        `"${String(t || '')
          .replace(/[\r\n]+/g, ' ')
          .replace(/"/g, '""')}"`;
      return [
        idx + 1,
        clean(item.word),
        clean(item.phonetic),
        clean(item.type),
        clean(item.vietnamese),
        clean(item.synonyms.join(', ')),
        clean(item.examples?.[0]?.text || ''),
      ].join(';');
    });
    const csv = '\uFEFFsep=;\n' + headers.join(';') + '\n' + rows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SAT_Vocabulary_${new Date().toLocaleDateString('vi-VN').replace(/\//g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function savePersonalKey(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = keyDraft.trim();
    setPersonalGeminiKey(cleaned);
    localStorage.setItem(storagePrefix + 'gemini_key', cleaned);
    setUsePersonalAI(Boolean(cleaned));
    setShowKeyModal(false);
    notify(
      cleaned
        ? 'Đã lưu Gemini Key cá nhân trên trình duyệt của bạn!'
        : 'Đã tắt Gemini Key cá nhân — dùng nguồn Từ điển miễn phí.',
      'success',
    );
  }

  const currentRank = [...RANKS].reverse().find((r) => level >= r.level) || RANKS[0];
  const xpCurr = (level - 1) * (level - 1) * 50;
  const xpNext = level * level * 50;
  const xpPct = Math.min(100, Math.max(0, ((xp - xpCurr) / Math.max(1, xpNext - xpCurr)) * 100));

  return (
    <div className="space-y-6">
      {/* Toast */}
      {notification && (
        <div className="fixed top-20 right-4 z-50 bg-white border-l-4 border-emerald-500 shadow-xl rounded-lg px-4 py-3 text-sm font-bold text-slate-800">
          {notification.message}
        </div>
      )}

      {/* Top Header Banner */}
      <div className="bg-[#003366] text-white rounded-2xl p-5 border-b-4 border-[#FFD700] flex flex-wrap items-center justify-between gap-4 shadow">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Từ Vựng SAT Thủ Khoa</h1>
          <p className="text-xs text-blue-100 mt-1">
            Phát âm chuẩn (Audio MP3 + Speech) · Đồng nghĩa WordHippo · Flashcard 3D · Thử thách tốc độ 30s
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-full bg-orange-500/20 border border-orange-300/40 text-amber-200">
            🔥 {streak} ngày liên tiếp
          </span>
          <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/20">
            Lv.{level} · {xp} XP
          </span>
          <button
            type="button"
            onClick={() => setShowKeyModal(true)}
            className="px-3 py-1.5 rounded-full bg-[#FFD700] text-[#003366] hover:bg-amber-300 transition cursor-pointer"
          >
            {personalGeminiKey ? '✓ Gemini cá nhân (BYOK)' : '⚙ Cài Gemini cá nhân (Tùy chọn)'}
          </button>
        </div>
      </div>

      {/* Main 12-col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          {/* Search Box */}
          <form
            onSubmit={(e) => handleSearch(e)}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-black text-sm uppercase text-[#004488]">Tra từ &amp; Phát âm</h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                {usePersonalAI && personalGeminiKey ? 'Gemini cá nhân' : 'Miễn phí (0 token)'}
              </span>
            </div>
            <input
              type="text"
              value={inputWord}
              onChange={(e) => setInputWord(e.target.value)}
              placeholder="Nhập từ tiếng Anh (VD: pragmatic)..."
              className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:border-[#004488] outline-none text-base font-medium"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#003366] font-black text-sm uppercase shadow-sm cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Đang tra từ & phát âm...' : 'Tra từ ngay (+15 XP)'}
            </button>
          </form>

          {/* Level & Weekly Activity */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-blue-50 border-2 border-[#004488] flex items-center justify-center text-xl font-black text-[#004488]">
                {level}
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Danh hiệu</div>
                <div className="text-lg font-black text-[#004488]">{currentRank.title}</div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                <span>{xp} XP</span>
                <span>
                  Mục tiêu ngày: {wordsToday}/{DAILY_GOAL} từ
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2.5">
                <div
                  className="bg-gradient-to-r from-[#004488] to-blue-500 h-2.5 rounded-full transition-all"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 pt-2 border-t border-slate-100 text-center">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, idx) => (
                <div key={d} className="flex flex-col items-center gap-1">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                      weeklyActivity[idx] ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {weeklyActivity[idx] ? '✓' : '·'}
                  </div>
                  <span className="text-[10px] text-slate-400">{d}</span>
                </div>
              ))}
            </div>
          </div>

          {/* History & Practice Tools */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase text-slate-500">Kho từ ({history.length})</h3>
              <div className="flex gap-1.5 text-xs font-bold">
                <button
                  onClick={startSpeedReview}
                  className="px-2.5 py-1 rounded bg-orange-50 text-orange-700 hover:bg-orange-100 cursor-pointer"
                >
                  ⏱ Tốc độ
                </button>
                <button
                  onClick={() => {
                    if (!history.length) return;
                    setCurrentCardIndex(0);
                    setIsFlipped(false);
                    setShowFlashcards(true);
                  }}
                  className="px-2.5 py-1 rounded bg-blue-50 text-[#004488] hover:bg-blue-100 cursor-pointer"
                >
                  🃏 Flashcard
                </button>
                <button
                  onClick={exportToExcel}
                  className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  📊 Excel
                </button>
              </div>
            </div>
            <button className="text-sm text-blue-800 mb-2" onClick={() => syncRef.current()}>
              {syncText}
            </button>
            <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto">
              {history.map((item) => (
                <div key={item.word} className="flex items-center rounded-xl bg-slate-100 text-sm">
                  <button className="px-2 py-2 font-bold" onClick={() => setResult(item)}>
                    {item.word}
                  </button>
                  <button className="px-1 text-blue-800" onClick={() => changeWord(item)}>
                    {item.mastered ? '✓ Đã thuộc' : 'Đánh dấu'}
                  </button>
                  <button
                    className="px-2"
                    aria-label={'Xóa ' + item.word}
                    onClick={() => changeWord(item, true)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Main Area */}
        <div className="lg:col-span-8 space-y-6">
          {!result && !loading && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-6 shadow-sm">
              <div className="max-w-xl mx-auto">
                <p
                  className="text-xl italic text-slate-600"
                  style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif' }}
                >
                  “{dailyQuote.text}”
                </p>
                <p className="text-xs font-black text-[#004488] uppercase tracking-widest mt-2">
                  — {dailyQuote.author}
                </p>
              </div>

              <div
                onClick={() => handleSearch(undefined, dailyWord)}
                className="max-w-md mx-auto p-6 rounded-2xl bg-gradient-to-br from-blue-50 to-amber-50/50 border-2 border-amber-300 cursor-pointer hover:shadow-md transition"
              >
                <div className="text-xs font-black uppercase text-amber-700 mb-1">Từ vựng của hôm nay</div>
                <div
                  className="text-4xl font-bold text-[#003366] my-2"
                  style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif' }}
                >
                  {dailyWord}
                </div>
                <div className="text-xs text-slate-500">Bấm để nghe phát âm &amp; học ngay</div>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {['Serendipity', 'Ephemeral', 'Pragmatic', 'Alacrity', 'Ubiquitous'].map((w) => (
                  <button
                    key={w}
                    onClick={() => handleSearch(undefined, w)}
                    className="px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:border-[#004488] hover:text-[#004488] text-xs font-bold cursor-pointer"
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <div className="text-base font-bold text-[#004488] animate-pulse">
                Đang tải phát âm, từ đồng nghĩa &amp; ví dụ ngữ cảnh...
              </div>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-5">
              {/* Hero Card */}
              <div className="rounded-2xl bg-[#004488] text-white p-7 shadow-lg relative overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-block px-3 py-0.5 rounded-full bg-white/15 text-[#FFD700] text-xs font-bold uppercase mb-2">
                      {result.type}
                    </span>
                    <h2
                      className="text-4xl sm:text-5xl font-bold tracking-tight"
                      style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif' }}
                    >
                      {result.word}
                    </h2>
                    <div className="flex items-center gap-3 mt-2 text-blue-100 text-lg italic">
                      <span>{result.phonetic || '/.../'}</span>
                      <button
                        type="button"
                        onClick={() => playPronunciation(result.word, result.audioUrl)}
                        className="px-3 py-1 rounded-full bg-[#FFD700] text-[#003366] text-xs font-black not-italic hover:bg-amber-300 transition cursor-pointer"
                      >
                        🔊 Nghe phát âm
                      </button>
                    </div>
                  </div>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-blue-100 font-semibold">
                    {result.sourceMode === 'gemini_byok' ? 'Gemini cá nhân' : 'Từ điển miễn phí'}
                  </span>
                </div>
                <div className="mt-5 pt-4 border-t border-white/15 text-xl sm:text-2xl text-amber-200 font-semibold">
                  “{result.vietnamese}”
                </div>
              </div>

              {/* Blurb & Origin */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border-l-4 border-amber-400 border border-slate-200 p-5">
                  <div className="text-xs font-black uppercase text-[#004488] mb-2">
                    Định nghĩa &amp; Sắc thái
                  </div>
                  <p
                    className="text-slate-700 leading-relaxed"
                    style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif', fontSize: '1.08rem' }}
                  >
                    {result.blurb || result.vietnamese}
                  </p>
                </div>
                <div className="bg-white rounded-xl border-l-4 border-slate-400 border border-slate-200 p-5">
                  <div className="text-xs font-black uppercase text-[#004488] mb-2">Gốc từ (Origin)</div>
                  <p
                    className="text-slate-700 italic leading-relaxed"
                    style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif', fontSize: '1.05rem' }}
                  >
                    {result.origin || 'Đang cập nhật...'}
                  </p>
                </div>
              </div>

              {/* Synonyms & Antonyms */}
              {(result.synonyms.length > 0 || result.antonyms.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <div className="text-xs font-black uppercase text-emerald-700 mb-2">
                      Từ đồng nghĩa (Synonyms)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.synonyms.map((s) => (
                        <button
                          key={s}
                          onClick={() => handleSearch(undefined, s)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <div className="text-xs font-black uppercase text-red-700 mb-2">
                      Từ trái nghĩa (Antonyms)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.antonyms.length > 0 ? (
                        result.antonyms.map((a) => (
                          <button
                            key={a}
                            onClick={() => handleSearch(undefined, a)}
                            className="px-2.5 py-1 rounded-lg bg-red-50 text-red-800 border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                          >
                            {a}
                          </button>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">Chưa có từ trái nghĩa phổ biến.</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Examples */}
              {result.examples.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="text-xs font-black uppercase text-[#004488]">Ví dụ ngữ cảnh</div>
                  {result.examples.map((ex, i) => (
                    <div key={i} className="pl-4 border-l-4 border-[#004488]/30 py-1">
                      <div className="text-[11px] font-bold uppercase text-amber-700">{ex.type}</div>
                      <p
                        className="text-slate-800 italic"
                        style={{
                          fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif',
                          fontSize: '1.1rem',
                        }}
                      >
                        “{ex.text}”
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Quiz */}
              {result.quizzes.length > 0 && (
                <div className="bg-slate-900 text-white rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-base uppercase text-[#FFD700]">Tháp Kiến Thức (Quiz)</h3>
                    <button
                      onClick={() => setQuizMode((v) => !v)}
                      className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold cursor-pointer"
                    >
                      {quizMode ? 'Ẩn Quiz' : 'Bắt đầu Quiz'}
                    </button>
                  </div>
                  {quizMode && result.quizzes[currentQuizIndex] && (
                    <div className="space-y-4">
                      <div className="text-xs text-slate-400 font-bold">
                        Cấp độ: {result.quizzes[currentQuizIndex].level} · Câu {currentQuizIndex + 1}/
                        {result.quizzes.length}
                      </div>
                      <p className="text-base bg-white/5 p-4 rounded-xl border-l-4 border-[#FFD700]">
                        {result.quizzes[currentQuizIndex].question}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {result.quizzes[currentQuizIndex].options.map((opt) => {
                          const st = quizStatus[currentQuizIndex];
                          const isCorrectOpt =
                            opt.trim().toLowerCase() ===
                            result.quizzes[currentQuizIndex].answer.trim().toLowerCase();
                          return (
                            <button
                              key={opt}
                              disabled={st === 'correct'}
                              onClick={() => handleQuizAnswer(opt)}
                              className={`p-3 rounded-xl border text-left text-sm font-semibold transition cursor-pointer ${
                                st === 'correct' && isCorrectOpt
                                  ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100'
                                  : 'bg-white/5 border-white/15 hover:border-[#FFD700]'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizStatus[currentQuizIndex] && (
                        <div className="p-3.5 rounded-xl bg-white/10 text-sm text-slate-100 space-y-2">
                          <div className="font-bold text-[#FFD700]">
                            {quizStatus[currentQuizIndex] === 'correct'
                              ? '✓ Chính xác!'
                              : 'Gợi ý & Giải thích:'}
                          </div>
                          <p>{result.quizzes[currentQuizIndex].explanation}</p>
                          {currentQuizIndex + 1 < result.quizzes.length && (
                            <button
                              onClick={() => setCurrentQuizIndex((i) => i + 1)}
                              className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                            >
                              Câu tiếp theo →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Personal Gemini Key Modal (BYOK) */}
      {showKeyModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4"
          onClick={() => setShowKeyModal(false)}
        >
          <form
            onSubmit={savePersonalKey}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-black text-[#003366]">Gemini API Key cá nhân (Tùy chọn)</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Mặc định hệ thống dùng nguồn từ điển &amp; phát âm <b>100% miễn phí</b> (không cần AI). Nếu muốn
              phân tích sâu hơn (Blurb, gốc từ Oxford, Quiz 3 cấp độ AI), bạn có thể lấy key miễn phí tại{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-700 underline font-bold"
              >
                aistudio.google.com/apikey
              </a>{' '}
              và dán vào đây. Key chỉ lưu trên trình duyệt của bạn, không gửi về server trung tâm.
            </p>
            <input
              type="password"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder="AIzaSy... (để trống để tắt)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#004488] text-white text-xs font-bold cursor-pointer"
              >
                Lưu cài đặt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Daily Bonus Modal */}
      {showDailyBonus && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <div className="text-4xl">🎁</div>
            <h3 className="text-xl font-black text-[#003366]">Điểm danh mỗi ngày!</h3>
            <p className="text-sm text-slate-600">Chúc bạn một ngày luyện SAT hiệu quả.</p>
            <div className="py-3 rounded-xl bg-amber-50 border border-amber-200 text-2xl font-black text-amber-600">
              +{XP_REWARDS.DAILY_LOGIN} XP
            </div>
            <button
              onClick={() => {
                addXP(XP_REWARDS.DAILY_LOGIN);
                setShowDailyBonus(false);
              }}
              className="w-full py-2.5 rounded-xl bg-[#004488] text-white font-bold text-sm cursor-pointer"
            >
              Nhận thưởng ngay
            </button>
          </div>
        </div>
      )}

      {/* Level Up Modal */}
      {showLevelUp && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4"
          onClick={() => setShowLevelUp(false)}
        >
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
            <div className="text-4xl">👑</div>
            <h3 className="text-2xl font-black text-[#003366]">Thăng cấp Level {level}!</h3>
            <p className="text-base font-bold text-amber-600">{currentRank.title}</p>
            <button
              onClick={() => setShowLevelUp(false)}
              className="w-full py-2.5 rounded-xl bg-[#004488] text-white font-bold text-sm cursor-pointer"
            >
              Tiếp tục chinh phục
            </button>
          </div>
        </div>
      )}

      {/* Flashcard Modal */}
      {showFlashcards && history[currentCardIndex] && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b flex items-center justify-between">
              <span className="font-bold text-sm text-[#003366]">
                Flashcard ({currentCardIndex + 1}/{history.length})
              </span>
              <button
                onClick={() => setShowFlashcards(false)}
                className="text-xs font-bold text-slate-500 cursor-pointer"
              >
                Đóng ✕
              </button>
            </div>
            <div
              onClick={() => setIsFlipped((v) => !v)}
              className="p-8 min-h-[260px] flex flex-col items-center justify-center text-center cursor-pointer"
            >
              {!isFlipped ? (
                <div className="space-y-4">
                  <div
                    className="text-4xl font-bold text-[#003366]"
                    style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif' }}
                  >
                    {history[currentCardIndex].word}
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-slate-500 italic">{history[currentCardIndex].phonetic}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playPronunciation(history[currentCardIndex].word, history[currentCardIndex].audioUrl);
                      }}
                      className="px-3 py-1 rounded-full bg-blue-50 text-[#004488] text-xs font-bold cursor-pointer"
                    >
                      🔊 Nghe
                    </button>
                  </div>
                  <div className="text-xs uppercase tracking-widest text-slate-400 pt-4">Bấm để lật thẻ</div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-2xl font-black text-[#004488]">
                    {history[currentCardIndex].vietnamese}
                  </div>
                  {history[currentCardIndex].synonyms.length > 0 && (
                    <div className="text-xs text-emerald-700 font-semibold">
                      Đồng nghĩa: {history[currentCardIndex].synonyms.slice(0, 5).join(', ')}
                    </div>
                  )}
                  {history[currentCardIndex].examples?.[0]?.text && (
                    <p className="text-sm italic text-slate-600">
                      “{history[currentCardIndex].examples[0].text}”
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t flex justify-between">
              <button
                disabled={currentCardIndex === 0}
                onClick={() => {
                  setCurrentCardIndex((c) => c - 1);
                  setIsFlipped(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-white border text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                ← Thẻ trước
              </button>
              <button
                disabled={currentCardIndex >= history.length - 1}
                onClick={() => {
                  setCurrentCardIndex((c) => c + 1);
                  setIsFlipped(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#004488] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Thẻ tiếp →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Speed Review 30s Modal */}
      {speedReviewMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/90 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-[#003366] text-white flex items-center justify-between">
              <span className="font-bold text-sm">⏱ Thử thách tốc độ 30s</span>
              <div className="flex items-center gap-3">
                <span className="font-mono font-black text-lg text-[#FFD700]">{speedData.timeLeft}s</span>
                <button
                  onClick={() => setSpeedReviewMode(false)}
                  className="text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="p-6 text-center space-y-5">
              {!speedData.isFinished ? (
                <>
                  <div className="text-xs font-bold uppercase text-slate-400">
                    Câu {speedData.currentIndex + 1}/{speedData.questions.length}
                  </div>
                  <div
                    className="text-4xl font-bold text-[#003366]"
                    style={{ fontFamily: '"Minion Pro", "Crimson Pro", Georgia, serif' }}
                  >
                    {speedData.questions[speedData.currentIndex]?.word}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {speedData.questions[speedData.currentIndex]?.options.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => handleSpeedAnswer(opt)}
                        className="p-3.5 rounded-xl border-2 border-slate-200 hover:border-[#004488] hover:bg-blue-50 text-sm font-semibold text-slate-800 cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-4 py-4">
                  <div className="text-5xl">🏆</div>
                  <h3 className="text-2xl font-black text-[#003366]">Hoàn thành!</h3>
                  <p className="text-base text-slate-600">
                    Đúng{' '}
                    <b className="text-emerald-600">
                      {speedData.score}/{speedData.questions.length}
                    </b>{' '}
                    câu
                  </p>
                  <button
                    onClick={() => {
                      addXP(speedData.score * XP_REWARDS.SPEED_REVIEW_CORRECT);
                      setSpeedReviewMode(false);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#004488] text-white font-bold text-sm cursor-pointer"
                  >
                    Nhận +{speedData.score * XP_REWARDS.SPEED_REVIEW_CORRECT} XP &amp; Đóng
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
