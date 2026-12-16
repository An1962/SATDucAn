import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { AdminAnalyticsClient } from './AdminAnalyticsClient';

export default async function AdminAnalyticsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/');

  return <AdminAnalyticsClient />;
}
