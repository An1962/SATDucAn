import { getSessionUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AssignedVocabSets } from '@/components/AssignedVocabSets';
import Vocab from './Vocab';
export default async function Page() {
  const u = await getSessionUser();
  if (!u) redirect('/login');
  return (
    <>
      <AssignedVocabSets />
      <Vocab user={u.id} />
    </>
  );
}
