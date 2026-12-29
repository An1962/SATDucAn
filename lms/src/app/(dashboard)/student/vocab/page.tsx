import { getSessionUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AssignedVocabSets } from '@/components/AssignedVocabSets';
import VocabStudioV4 from './VocabStudioV4';

export default async function Page() {
  const u = await getSessionUser();
  if (!u) redirect('/login');
  return (
    <div className="space-y-4">
      <AssignedVocabSets />
      <VocabStudioV4 studentName={u.fullName} />
    </div>
  );
}
