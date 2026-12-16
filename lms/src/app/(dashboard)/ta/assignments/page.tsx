import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { TaAssignmentsClient } from './TaAssignmentsClient';

export default async function TaAssignmentsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <TaAssignmentsClient />;
}
