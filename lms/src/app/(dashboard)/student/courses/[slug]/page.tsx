import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { CourseDetailClient } from './CourseDetailClient';

export default async function StudentCourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const { slug } = await params;
  return (
    <CourseDetailClient
      slug={slug}
      watermarkText={`${user.fullName} - ${user.email}`}
    />
  );
}
