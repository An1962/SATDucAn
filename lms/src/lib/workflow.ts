export function parseLead(input: unknown) {
  if (!input || typeof input !== 'object') return null;
  const v = input as Record<string, unknown>;
  const str = (key: string) => (typeof v[key] === 'string' ? v[key].trim() : '');
  const lang = str('lang'),
    fullName = str('fullName'),
    contact = str('contact');
  if (
    !['vi', 'en'].includes(lang) ||
    fullName.length < 2 ||
    fullName.length > 120 ||
    !/\p{L}/u.test(fullName) ||
    contact.length > 160
  )
    return null;
  if (
    !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(contact) &&
    !(/^\+?[\d ().-]+$/.test(contact) && /^\d{8,15}$/.test(contact.replace(/\D/g, '')))
  )
    return null;
  if (
    ['schoolOrScore', 'targetDateOrScore', 'timeZone'].some(
      (k) => v[k] !== undefined && (typeof v[k] !== 'string' || str(k).length > 200),
    )
  )
    return null;
  return {
    lang,
    fullName,
    contact,
    schoolOrScore: str('schoolOrScore'),
    targetDateOrScore: str('targetDateOrScore'),
    timeZone: str('timeZone'),
    source: 'landing_' + lang,
  };
}
export function hot<T extends { questionId: string }>(items: T[]) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const list = groups.get(item.questionId) ?? [];
    list.push(item);
    groups.set(item.questionId, list);
  }
  return Array.from(groups.values()).sort((a, b) => b.length - a.length);
}
export function replies(rows: { id: string; studentId: string }[], response: string, actor: string) {
  const answeredAt = new Date();
  return {
    ids: rows.map((r) => r.id),
    update: { answeredAt, answeredById: actor, response, status: 'answered' },
    notices: [...new Set(rows.map((r) => r.studentId))].map((userId) => ({
      userId,
      type: 'qa_reply',
      title: 'Có giải đáp mới',
      body: 'Mở mục Hỏi bài để xem câu trả lời.',
      link: '/student?qa=1',
    })),
  };
}
