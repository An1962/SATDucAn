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
export function splitList(value: unknown): string[] {
  return String(value ?? '')
    .split(/[,;\r\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseEmailList(value: unknown): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of splitList(value)) {
    const email = item.toLowerCase();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && !seen.has(email)) {
      seen.add(email);
      out.push(email);
    }
  }
  return out;
}

export function cleanPhoneList(value: unknown): string | null {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of splitList(value)) {
    const p = cleanPhone(item);
    if (p && !seen.has(p)) {
      seen.add(p);
      out.push(p);
    }
  }
  return out.length ? out.join(', ') : null;
}

export function mergeUniqueValues(existing: string | null | undefined, incoming: string | null | undefined, isEmail = false): string | null {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...splitList(existing), ...splitList(incoming)]) {
    const key = isEmail ? item.toLowerCase() : normalized(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(isEmail ? item.toLowerCase() : item);
  }
  return out.length ? out.join(', ') : null;
}

export function parseContact(raw: Record<string, unknown>) {
  const keys = Object.entries(raw).map(([k, v]) => [normalized(k), String(v ?? '').trim()]);
  const find = (...names: string[]) => keys.find(([k, v]) => v && names.includes(k))?.[1] || '';
  const rawParentEmail = find('parentemail', 'emailcuaphuhuynh', 'emailphuhuynh');
  const parsedParentEmails = parseEmailList(rawParentEmail);
  return {
    full_name: find('fullname', 'hotenhocsinh', 'hovatenhocsinh', 'hotenhocvien'),
    email: find('email', 'emailcuahocsinh', 'emailhocsinh', 'studentemail', 'emailhocvien').toLowerCase(),
    phone: phoneKey(
      find('phone', 'studentphone', 'sodienthoaihocsinh', 'sdthocsinh', 'sodienthoaicuahocsinh'),
    ),
    parent_name: find('parentname', 'hovatenphuhuynh', 'hotenphuhuynh', 'tenph'),
    parent_phone:
      cleanPhoneList(
        find('parentphone', 'sodienthoaicuaphuhuynh', 'sodienthoaiphuhuynh', 'sdtphuhuynh'),
      ) || '',
    parent_email: parsedParentEmails.length ? parsedParentEmails.join(', ') : rawParentEmail.toLowerCase(),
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
  const byParentPhone = new Map<string, Set<string>>();
  const byFullName = new Map<string, Set<string>>();
  const add = (k: string, v: string, map: Map<string, Set<string>>) => {
    if (!k || !v) return;
    if (!map.has(k)) map.set(k, new Set());
    map.get(k)!.add(v);
  };
  for (const row of students) {
    const s = parseContact(row);
    add(s.phone, s.email, byPhone);
    add(s.email, s.phone, byEmail);
    for (const pp of splitList(s.parent_phone)) {
      add(pp, s.email, byParentPhone);
    }
    if (s.full_name && s.email) {
      add(normalized(s.full_name), s.email, byFullName);
    }
  }

  // Group parent rows by resolved student identity (student email if uniquely inferred, else student phone)
  // so 2 parents of the same student (e.g. Father + Mother) are merged cleanly instead of conflicting.
  type ResolvedParent = {
    row: Row;
    idx: number;
    p: ReturnType<typeof parseContact>;
    resolvedEmail: string;
    studentKey: string;
    identityConflict: boolean;
    ts: number;
  };

  let identityConflicts = 0;
  const resolved: ResolvedParent[] = parents.map((row, idx) => {
    const p = parseContact(row);
    const emailsFromPhone = p.phone ? byPhone.get(p.phone) : undefined;
    let inferred = emailsFromPhone?.size === 1 ? [...emailsFromPhone][0] : '';

    if (!inferred && !p.email) {
      // Fallback 1: unique match via parent_phone listed on student sheet
      const pPhones = splitList(p.parent_phone);
      const viaParentPhone = new Set<string>();
      for (const pp of pPhones) {
        const hit = byParentPhone.get(pp);
        if (hit) hit.forEach((em) => viaParentPhone.add(em));
      }
      if (viaParentPhone.size === 1) {
        inferred = [...viaParentPhone][0];
      }
    }

    if (!inferred && !p.email && p.full_name) {
      // Fallback 2: 100% unique full_name across the entire student sheet
      const viaName = byFullName.get(normalized(p.full_name));
      if (viaName?.size === 1) {
        inferred = [...viaName][0];
      }
    }

    const email = p.email || inferred;
    const identityConflict =
      (emailsFromPhone?.size || 0) > 1 ||
      !!(p.email && emailsFromPhone?.size === 1 && !emailsFromPhone.has(p.email)) ||
      !!(
        email &&
        p.phone &&
        byEmail.has(email) &&
        byEmail.get(email)!.size > 0 &&
        (!byEmail.get(email)!.has(p.phone) || byEmail.get(email)!.size > 1)
      );

    if (identityConflict) identityConflicts++;

    return {
      row,
      idx,
      p,
      resolvedEmail: email,
      studentKey: email || p.phone || '',
      identityConflict,
      ts: parseRowTimestamp(row),
    };
  });

  // Group non-conflicting rows by studentKey to merge multiple parents (names, phones, emails)
  const grouped = new Map<string, ResolvedParent[]>();
  const passthrough: Array<{ row: Row; conflict: boolean; skippedOlder: boolean }> = [];

  for (const item of resolved) {
    if (!item.studentKey || item.identityConflict) {
      passthrough.push({
        row: item.resolvedEmail && !item.p.email ? { studentemail: item.resolvedEmail, ...item.row } : item.row,
        conflict: item.identityConflict,
        skippedOlder: false,
      });
      continue;
    }
    if (!grouped.has(item.studentKey)) grouped.set(item.studentKey, []);
    grouped.get(item.studentKey)!.push(item);
  }

  let multiParentCount = 0;
  const mergedPairs: Array<{ row: Row; conflict: boolean; skippedOlder: boolean }> = [...passthrough];

  for (const items of grouped.values()) {
    // Sort chronologically (newest last) so merged fields preserve latest priority
    items.sort((a, b) => a.ts - b.ts || a.idx - b.idx);
    const studentEmail = items.find((i) => i.resolvedEmail)?.resolvedEmail || '';

    const allEmails: string[] = [];
    const distinctEmails: string[] = [];
    let mergedNames: string | null = null;
    let mergedPhones: string | null = null;

    for (const item of items) {
      mergedNames = mergeUniqueValues(mergedNames, item.p.parent_name, false);
      mergedPhones = cleanPhoneList([mergedPhones, item.p.parent_phone].filter(Boolean).join(', '));
      for (const em of parseEmailList(item.p.parent_email)) {
        if (!allEmails.includes(em)) allEmails.push(em);
        if (!studentEmail || em !== studentEmail.toLowerCase()) {
          if (!distinctEmails.includes(em)) distinctEmails.push(em);
        }
      }
    }

    const effectiveEmails = distinctEmails.length > 0 ? distinctEmails : allEmails;
    if (effectiveEmails.length > 1) multiParentCount++;

    const latestItem = items[items.length - 1];
    const baseRow: Row = {
      ...(studentEmail && !latestItem.p.email ? { studentemail: studentEmail } : {}),
      parent_name: mergedNames || latestItem.p.parent_name,
      parent_phone: mergedPhones || latestItem.p.parent_phone,
      parent_email: effectiveEmails.join(', '),
      ...latestItem.row,
    };

    mergedPairs.push({
      row: baseRow,
      conflict: false,
      skippedOlder: false,
    });
  }

  return {
    pairs: mergedPairs,
    identityConflicts,
    multiParentCount,
  };
}

// Only student identifiers can link a parent response to a learner.
export function enrichStudentsWithParents(students: Row[], parents: Row[]): Row[] {
  const candidates = parents.map(parseContact).filter((p) => parseEmailList(p.parent_email).length > 0);
  return students.map((row) => {
    const s = parseContact(row);
    const existingEmails = parseEmailList(s.parent_email);
    const hasDistinctExisting = existingEmails.some((e) => !s.email || e !== s.email.toLowerCase());
    if (hasDistinctExisting) return row;

    const rawMatches = candidates.filter(
      (p) => (s.phone && p.phone === s.phone) || (s.email && p.email === s.email),
    );
    if (
      rawMatches.some(
        (p) => (s.email && p.email && p.email !== s.email) || (s.phone && p.phone && p.phone !== s.phone),
      )
    )
      return row;

    const allEmails: string[] = [];
    const distinctEmails: string[] = [];
    let mergedNames: string | null = s.parent_name || null;
    let mergedPhones: string | null = s.parent_phone || null;
    for (const m of rawMatches) {
      mergedNames = mergeUniqueValues(mergedNames, m.parent_name, false);
      mergedPhones = cleanPhoneList([mergedPhones, m.parent_phone].filter(Boolean).join(', '));
      for (const em of parseEmailList(m.parent_email)) {
        if (!allEmails.includes(em)) allEmails.push(em);
        if (!s.email || em !== s.email.toLowerCase()) {
          if (!distinctEmails.includes(em)) distinctEmails.push(em);
        }
      }
    }
    const chosen = distinctEmails.length > 0 ? distinctEmails : allEmails;
    if (!chosen.length) return row;
    return {
      ...row,
      parent_email: chosen.join(', '),
      parent_name: mergedNames || s.parent_name,
      parent_phone: mergedPhones || s.parent_phone,
    };
  });
}
