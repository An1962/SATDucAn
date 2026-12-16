import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { TaAttendanceClient } from './TaAttendanceClient';

export default async function TaAttendancePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  return <TaAttendanceClient />;
}
