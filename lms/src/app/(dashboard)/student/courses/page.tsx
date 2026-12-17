import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { StudentCoursesClient } from './StudentCoursesClient';

export default async function StudentCoursesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  return <StudentCoursesClient />;
}
