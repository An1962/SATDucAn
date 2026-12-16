import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminExamsClient } from './AdminExamsClient';

export default async function AdminExamsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <AdminExamsClient />;
}
