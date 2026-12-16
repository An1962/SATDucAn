import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { TaReportsClient } from './TaReportsClient';

export default async function TaReportsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <TaReportsClient />;
}
