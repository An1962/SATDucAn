import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminStaffClient } from './AdminStaffClient';

export default async function AdminStaffPage() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    redirect('/login');
  }
  return <AdminStaffClient />;
}
