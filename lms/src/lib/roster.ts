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
