import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { ErrorLogsClient } from './ErrorLogsClient';

export default async function StudentErrorLogsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  return <ErrorLogsClient />;
}
