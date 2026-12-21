import { getSessionUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Vocab from './Vocab';
export default async function Page() {
  const u = await getSessionUser();
  if (!u) redirect('/login');
  return <Vocab user={u.id} />;
}
