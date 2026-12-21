import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { ExamEditorClient } from './ExamEditorClient';

export default async function AdminExamEditPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  const { id } = await props.params;
  const { returnTo } = await props.searchParams;
  return (
    <ExamEditorClient
      examId={id}
      returnTo={
        returnTo && /^\/admin\/courses\/[\w-]+(\?lessonId=[\w-]+)?$/.test(returnTo) ? returnTo : undefined
      }
    />
  );
}
