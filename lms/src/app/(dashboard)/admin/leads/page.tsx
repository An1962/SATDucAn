import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminLeadsClient } from './AdminLeadsClient';

export default async function AdminLeadsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  if (user.role !== 'admin') redirect('/admin/classes');
  return <AdminLeadsClient />;
}
