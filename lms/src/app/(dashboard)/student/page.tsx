import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { StudentHomeClient } from './StudentHomeClient';

export default async function StudentPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  return <StudentHomeClient />;
}
