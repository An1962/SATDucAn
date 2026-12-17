import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { StudentDetailClient } from './StudentDetailClient';

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  const { id } = await params;
  return <StudentDetailClient studentId={id} />;
}
