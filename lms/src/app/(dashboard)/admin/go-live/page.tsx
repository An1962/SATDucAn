import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminGoLiveClient } from './AdminGoLiveClient';

export default async function AdminGoLivePage() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    redirect('/login');
  }
  return <AdminGoLiveClient />;
}
