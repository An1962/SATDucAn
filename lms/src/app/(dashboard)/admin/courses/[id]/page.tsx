import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { CourseAdminDetailClient } from './CourseAdminDetailClient';

export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  const { id } = await params;
  return <CourseAdminDetailClient courseId={id} />;
}
