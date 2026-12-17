import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminCoursesClient } from './AdminCoursesClient';

export default async function AdminCoursesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <AdminCoursesClient />;
}
