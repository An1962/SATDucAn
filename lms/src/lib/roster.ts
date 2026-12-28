export function normalized(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}
export function phoneKey(value: unknown) {
  const s = String(value ?? '')
    .replace(/\D/g, '')
    .replace(/^0084|^84/, '0');
  return /^\d{9}$/.test(s) ? '0' + s : /^0\d{9}$/.test(s) ? s : '';
}

/**
 * Strips spaces, dashes, dots, parentheses from phone input (e.g. "036 286 3856" -> "0362863856").
 */
export function cleanPhone(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const normalized = phoneKey(raw);
  if (normalized) return normalized;
  const compact = raw.replace(/[\s.\-()]/g, '');
  return compact || null;
}

export interface AttendanceStudentLite {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
}

export interface AttendanceBulkMatchResult {
  matched: Array<{ input: string; student: AttendanceStudentLite }>;
  ambiguous: Array<{ input: string; candidates: AttendanceStudentLite[] }>;
  unmatched: string[];
}

/**
 * Matches pasted attendance names (from paper/AI OCR) against a class roster.
 * - Normalizes Vietnamese diacritics & strips numbering prefixes (e.g. "1. ", "- ").
 * - Flags duplicate/ambiguous matches so the TA can resolve them in red!
 */
export function matchAttendanceNames(
  rawText: string,
  students: AttendanceStudentLite[],
): AttendanceBulkMatchResult {
  const lines = rawText
    .split(/[\r\n,;]+/)
    .map((line) => line.replace(/^\s*(?:\d+[.):\-\s]+|[-•*+]\s*)/, '').trim())
    .filter(Boolean);

  const normalizedRoster = students.map((s) => {
    const fold = s.fullName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const tokens = fold.split(' ').filter(Boolean);
    return { student: s, fold, tokens, phone: cleanPhone(s.phone) || '' };
  });

  const matched: AttendanceBulkMatchResult['matched'] = [];
  const ambiguous: AttendanceBulkMatchResult['ambiguous'] = [];
  const unmatched: string[] = [];

  for (const input of lines) {
    const foldInput = input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!foldInput) continue;

    const inputPhone = cleanPhone(input) || '';
    let hits = inputPhone ? normalizedRoster.filter((r) => r.phone && r.phone === inputPhone) : [];

    // 1. Exact full-name match
    if (hits.length === 0) {
      hits = normalizedRoster.filter((r) => r.fold === foldInput);
    }

    // 2. Suffix match (e.g. "Bảo An" matches "Trần Bảo An", or "An" matches last token)
    if (hits.length === 0) {
      hits = normalizedRoster.filter(
        (r) =>
          r.fold.endsWith(' ' + foldInput) ||
          (foldInput.indexOf(' ') === -1 && r.tokens[r.tokens.length - 1] === foldInput),
      );
    }

    // 3. Substring containment fallback
    if (hits.length === 0) {
      hits = normalizedRoster.filter((r) => r.fold.includes(foldInput));
    }

    if (hits.length === 1) {
      matched.push({ input, student: hits[0].student });
    } else if (hits.length > 1) {
      ambiguous.push({ input, candidates: hits.map((h) => h.student) });
    } else {
      unmatched.push(input);
    }
  }

  return { matched, ambiguous, unmatched };
}
export function parseContact(raw: Record<string, unknown>) {
  const keys = Object.entries(raw).map(([k, v]) => [normalized(k), String(v ?? '').trim()]);
  const find = (...names: string[]) => keys.find(([k, v]) => v && names.includes(k))?.[1] || '';
  return {
    full_name: find('fullname', 'hotenhocsinh', 'hovatenhocsinh', 'hotenhocvien'),
    email: find('email', 'emailcuahocsinh', 'emailhocsinh', 'studentemail', 'emailhocvien').toLowerCase(),
    phone: phoneKey(
      find('phone', 'studentphone', 'sodienthoaihocsinh', 'sdthocsinh', 'sodienthoaicuahocsinh'),
    ),
    parent_name: find('parentname', 'hovatenphuhuynh', 'hotenphuhuynh', 'tenph'),
    parent_phone: phoneKey(
      find('parentphone', 'sodienthoaicuaphuhuynh', 'sodienthoaiphuhuynh', 'sdtphuhuynh'),
    ),
    parent_email: find('parentemail', 'emailcuaphuhuynh', 'emailphuhuynh').toLowerCase(),
    class_code: find('classcode', 'malop', 'lop', 'lopsathocsinhdangtheohoc'),
  };
}
type Person = { id: string; email: string; phone: string | null; role: string };
export function matchContact<T extends Person>(people: T[], email: string, phone: string) {
  const hits = people.filter(
    (u) => (email && u.email.toLowerCase() === email) || (phone && phoneKey(u.phone) === phone),
  );
  const u = hits[0];
  if (
    hits.length > 1 ||
    (u &&
      (u.role !== 'student' ||
        (email && u.email.toLowerCase() !== email) ||
        (phone && phoneKey(u.phone) && phoneKey(u.phone) !== phone)))
  )
    return 'conflict';
  return u || null;
}

export function contactTab(names: string[], parents: boolean) {
  const suffix = parents ? 'phuhuynhdien' : 'hocsinhdien';
  const preferred = parents ? 'formphuhuynhdien' : 'formhocsinhdien2026';
  const exact = names.find((n) => normalized(n) === preferred);
  const candidates = names.filter((n) => normalized(n).includes(suffix));
  return exact ?? (candidates.length === 1 ? candidates[0] : undefined);
}
type Row = Record<string, unknown>;
export function reconcileContacts(students: Row[], parents: Row[]) {
  const byPhone = new Map<string, Set<string>>();
  const add = (k: string, v: string, map: Map<string, Set<string>>) => {
    if (!k || !v) return;
    if (!map.has(k)) map.set(k, new Set());
    map.get(k)!.add(v);
  };
  const byEmail = new Map<string, Set<string>>();
  for (const row of students) {
    const s = parseContact(row);
    add(s.phone, s.email, byPhone);
    add(s.email, s.phone, byEmail);
  }
  const families = new Map<string, Set<string>>();
  for (const row of parents) {
    const p = parseContact(row);
    add(p.phone, p.parent_email, families);
  }
  return parents.map((row) => {
    const p = parseContact(row),
      emails = byPhone.get(p.phone);
    const inferred = emails?.size === 1 ? [...emails][0] : '';
    const email = p.email || inferred;
    const conflict =
      (emails?.size || 0) > 1 ||
      (families.get(p.phone)?.size || 0) > 1 ||
      !!(p.email && inferred && p.email !== inferred) ||
      !!(
        email &&
        p.phone &&
        byEmail.has(email) &&
        (!byEmail.get(email)!.has(p.phone) || byEmail.get(email)!.size > 1)
      );
    return { row: email && !p.email ? { studentemail: email, ...row } : row, conflict };
  });
}

function parseRowTimestamp(row: Row): number {
  const entry = Object.entries(row).find(([k]) => {
    const nk = normalized(k);
    return nk === 'timestamp' || nk === 'dauthoigian' || nk === 'thoigian';
  });
  const raw = String(entry?.[1] ?? '').trim();
  if (!raw) return 0;
  const parsed = Date.parse(raw);
  if (Number.isFinite(parsed)) return parsed;
  // Fallback for DD/MM/YYYY HH:mm:ss
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(raw);
  if (m) {
    const [, a, b, y, hh = '0', mm = '0', ss = '0'] = m;
    const d = new Date(Number(y), Number(b) - 1, Number(a), Number(hh), Number(mm), Number(ss)).getTime();
    if (Number.isFinite(d)) return d;
  }
  return 0;
}

export function reconcileContactsSmart(students: Row[], parents: Row[], preferLatestParent = true) {
  const byPhone = new Map<string, Set<string>>();
  const byEmail = new Map<string, Set<string>>();
  const add = (k: string, v: string, map: Map<string, Set<string>>) => {
    if (!k || !v) return;
    if (!map.has(k)) map.set(k, new Set());
    map.get(k)!.add(v);
  };
  for (const row of students) {
    const s = parseContact(row);
    add(s.phone, s.email, byPhone);
    add(s.email, s.phone, byEmail);
  }

  // Track which student phones have multiple distinct parent emails.
  // If a student has at least one parent_email distinct from their own student email,
  // ignore rows where parent_email accidentally repeats the student's own email.
  const allParentEmailsByKey = new Map<string, Set<string>>();
  const distinctParentEmailsByKey = new Map<string, Set<string>>();
  for (const row of parents) {
    const p = parseContact(row);
    const key = p.phone || p.email;
    if (!key || !p.parent_email) continue;
    add(key, p.parent_email, allParentEmailsByKey);
    const studentEmails = byPhone.get(p.phone);
    const isSameAsStudent =
      (p.email && p.parent_email === p.email) || (studentEmails && studentEmails.has(p.parent_email));
    if (!isSameAsStudent) {
      add(key, p.parent_email, distinctParentEmailsByKey);
    }
  }
  const multiParentPhones = new Set<string>();
  for (const [k, allSet] of allParentEmailsByKey.entries()) {
    const effective = distinctParentEmailsByKey.get(k)?.size ? distinctParentEmailsByKey.get(k)! : allSet;
    if (effective.size > 1) multiParentPhones.add(k);
  }

  // Pick the best parent row per student key by:
  // 1) valid parent_email -> 2) parent_email distinct from student's own email -> 3) newest Timestamp -> 4) later row index
  const bestByKey = new Map<
    string,
    { idx: number; hasEmail: number; isDistinctParentEmail: number; ts: number }
  >();
  parents.forEach((row, idx) => {
    const p = parseContact(row);
    const key = p.phone || p.email;
    if (!key) return;
    if (!p.parent_email && !p.parent_phone && !p.parent_name) return;

    const emails = byPhone.get(p.phone);
    const studentEmail = p.email || (emails?.size === 1 ? [...emails][0] : '');
    const hasEmail = p.parent_email && p.parent_email.includes('@') ? 1 : 0;
    const isDistinctParentEmail =
      hasEmail && (!studentEmail || p.parent_email.toLowerCase() !== studentEmail.toLowerCase()) ? 1 : 0;
    const ts = parseRowTimestamp(row);

    const prev = bestByKey.get(key);
    const isBetter =
      !prev ||
      hasEmail > prev.hasEmail ||
      (hasEmail === prev.hasEmail && isDistinctParentEmail > prev.isDistinctParentEmail) ||
      (hasEmail === prev.hasEmail &&
        isDistinctParentEmail === prev.isDistinctParentEmail &&
        (ts > prev.ts || (ts === prev.ts && idx > prev.idx)));

    if (isBetter) {
      bestByKey.set(key, { idx, hasEmail, isDistinctParentEmail, ts });
    }
  });

  let identityConflicts = 0;
  const pairs: Array<{ row: Row; conflict: boolean; skippedOlder: boolean }> = [];

  parents.forEach((row, idx) => {
    const p = parseContact(row);
    const key = p.phone || p.email;
    const emails = byPhone.get(p.phone);
    const inferred = emails?.size === 1 ? [...emails][0] : '';
    const email = p.email || inferred;

    const identityConflict =
      (emails?.size || 0) > 1 ||
      !!(p.email && inferred && p.email !== inferred) ||
      !!(
        email &&
        p.phone &&
        byEmail.has(email) &&
        (!byEmail.get(email)!.has(p.phone) || byEmail.get(email)!.size > 1)
      );

    if (identityConflict) identityConflicts++;

    const hasDistinctParent = Boolean(key && (distinctParentEmailsByKey.get(key)?.size || 0) > 0);
    const isSelfEmailRow = Boolean(
      hasDistinctParent &&
        p.parent_email &&
        ((email && p.parent_email === email) || (emails && emails.has(p.parent_email))),
    );
    const multiParentConflict = !preferLatestParent && Boolean(key && multiParentPhones.has(key));
    const chosenIdx = key ? bestByKey.get(key)?.idx : undefined;
    const skippedOlder =
      isSelfEmailRow || (preferLatestParent && Boolean(key) && chosenIdx !== undefined && chosenIdx !== idx);

    pairs.push({
      row: email && !p.email ? { studentemail: email, ...row } : row,
      conflict: identityConflict || multiParentConflict,
      skippedOlder,
    });
  });

  return {
    pairs: pairs.filter((p) => !p.skippedOlder),
    identityConflicts,
    multiParentCount: multiParentPhones.size,
  };
}

// Only student identifiers can link a parent response to a learner.
export function enrichStudentsWithParents(students: Row[], parents: Row[]): Row[] {
  const candidates = parents.map(parseContact).filter((p) => p.parent_email && p.parent_email.includes('@'));
  return students.map((row) => {
    const s = parseContact(row);
    if (s.parent_email && (!s.email || s.parent_email !== s.email)) return row;
    const rawMatches = candidates.filter(
      (p) => (s.phone && p.phone === s.phone) || (s.email && p.email === s.email),
    );
    if (
      rawMatches.some(
        (p) => (s.email && p.email && p.email !== s.email) || (s.phone && p.phone && p.phone !== s.phone),
      )
    )
      return row;
    const distinctMatches = s.email
      ? rawMatches.filter((p) => p.parent_email.toLowerCase() !== s.email.toLowerCase())
      : rawMatches;
    const matches = distinctMatches.length > 0 ? distinctMatches : rawMatches;
    if (new Set(matches.map((p) => p.parent_email)).size !== 1) return row;
    const hit = matches[matches.length - 1];
    return {
      ...row,
      parent_email: hit.parent_email,
      parent_name: s.parent_name || hit.parent_name,
      parent_phone: s.parent_phone || hit.parent_phone,
    };
  });
}
