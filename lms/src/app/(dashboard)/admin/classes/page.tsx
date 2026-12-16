import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminClassesClient } from './AdminClassesClient';

export default async function AdminClassesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <AdminClassesClient />;
}
