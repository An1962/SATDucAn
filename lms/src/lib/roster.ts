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
    class_code: find('classcode', 'malop', 'lop'),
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
