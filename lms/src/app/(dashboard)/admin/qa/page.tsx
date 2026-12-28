import { getSessionUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { QA } from './QA';
export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (!['admin', 'ta'].includes(user.role)) redirect('/student');
  return <QA />;
}
