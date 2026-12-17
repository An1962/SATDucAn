import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminStudentsClient } from './AdminStudentsClient';

export default async function AdminStudentsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <AdminStudentsClient />;
}
