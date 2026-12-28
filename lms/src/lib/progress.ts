type Lesson = { lessonType: string; id: string; assignmentId: string | null };
export function media(l: Lesson) {
  return ['video_embed', 'document_pdf'].includes(l.lessonType);
}
export function progressKey(userId: string, lessonId: string) {
  return { where: { userId_lessonId: { userId, lessonId } }, create: { userId, lessonId }, update: {} };
}
export function completion(list: Lesson[], marked: Set<string>, submitted: Set<string>) {
  const done = list.filter((l) =>
    media(l) ? marked.has(l.id) : l.assignmentId && submitted.has(l.assignmentId),
  ).length;
  return { done, total: list.length, pct: list.length ? Math.round((100 * done) / list.length) : 0 };
}
