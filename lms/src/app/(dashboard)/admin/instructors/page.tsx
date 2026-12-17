import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminInstructorsClient } from './AdminInstructorsClient';

export default async function AdminInstructorsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <AdminInstructorsClient />;
}
