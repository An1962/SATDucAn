import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { GradebookClient } from './GradebookClient';

export default async function ClassGradebookPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  const { classId } = await params;
  return <GradebookClient classId={classId} />;
}
