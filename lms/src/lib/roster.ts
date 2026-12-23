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
    let hits = inputPhone
      ? normalizedRoster.filter((r) => r.phone && r.phone === inputPhone)
      : [];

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
  const find = (...names: string[]) => keys.find(([k]) => names.includes(k))?.[1] || '';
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

export function reconcileContactsSmart(
  students: Row[],
  parents: Row[],
  preferLatestParent = true,
) {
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

  // Track which student phones have multiple distinct parent emails
  const families = new Map<string, Set<string>>();
  for (const row of parents) {
    const p = parseContact(row);
    add(p.phone, p.parent_email, families);
  }
  const multiParentPhones = new Set<string>();
  for (const [k, v] of families.entries()) {
    if (v.size > 1) multiParentPhones.add(k);
  }

  // If preferLatestParent is true, prefer the latest row WITH a valid parent_email per student key
  const latestIndexByKey = new Map<string, number>();
  const latestWithEmailByKey = new Map<string, number>();
  if (preferLatestParent) {
    parents.forEach((row, idx) => {
      const p = parseContact(row);
      const key = p.phone || p.email;
      if (!key) return;
      if (p.parent_email || p.parent_phone || p.parent_name) {
        latestIndexByKey.set(key, idx);
      }
      if (p.parent_email && p.parent_email.includes('@')) {
        latestWithEmailByKey.set(key, idx);
      }
    });
  }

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

    const multiParentConflict = !preferLatestParent && multiParentPhones.has(p.phone);
    const chosenIdx = key
      ? latestWithEmailByKey.get(key) ?? latestIndexByKey.get(key)
      : undefined;
    const skippedOlder =
      preferLatestParent && Boolean(key) && chosenIdx !== undefined && chosenIdx !== idx;

    pairs.push({
      row: email && !p.email ? { studentemail: email, ...row } : row,
      conflict: identityConflict || multiParentConflict,
      skippedOlder,
    });
  });

  return {
    pairs: preferLatestParent ? pairs.filter((p) => !p.skippedOlder) : pairs,
    identityConflicts,
    multiParentCount: multiParentPhones.size,
  };
}

/**
 * Enriches student rows from the student tab with latest parent_email/parent_name/parent_phone
 * from the parent tab (matching uniquely by student phone, or by parent_phone if student phone is missing).
 */
export function enrichStudentsWithParents(students: Row[], parents: Row[]): Row[] {
  const byStuPhone = new Map<string, { parent_email: string; parent_name: string; parent_phone: string }>();
  const byParPhone = new Map<string, { parent_email: string; parent_name: string; parent_phone: string }>();

  for (const row of parents) {
    const p = parseContact(row);
    if (!p.parent_email || !p.parent_email.includes('@')) continue;
    const info = {
      parent_email: p.parent_email,
      parent_name: p.parent_name,
      parent_phone: p.parent_phone,
    };
    if (p.phone) byStuPhone.set(p.phone, info);
    if (p.parent_phone) byParPhone.set(p.parent_phone, info);
  }

  return students.map((row) => {
    const s = parseContact(row);
    if (s.parent_email && s.parent_email.includes('@')) return row;
    const hit =
      (s.phone && byStuPhone.get(s.phone)) ||
      (s.parent_phone && byParPhone.get(s.parent_phone));
    if (!hit) return row;
    return {
      ...row,
      parent_email: hit.parent_email,
      ...(s.parent_name ? {} : hit.parent_name ? { parent_name: hit.parent_name } : {}),
      ...(s.parent_phone ? {} : hit.parent_phone ? { parent_phone: hit.parent_phone } : {}),
    };
  });
}
