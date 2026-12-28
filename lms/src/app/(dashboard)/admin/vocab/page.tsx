import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminVocabClient } from './AdminVocabClient';

export default async function AdminVocabPage() {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'ta')) {
    redirect('/login');
  }
  return <AdminVocabClient />;
}
