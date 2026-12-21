import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { redirect } from 'next/navigation';
import { Landing } from '@/components/Landing';
export default async function Page() {
  if ((await getSessionUser())?.role !== 'admin') redirect('/');
  return (
    <Landing
      edit
      initial={JSON.parse(
        (await prisma.systemSetting.findUnique({ where: { key: 'landing' } }))?.value || '[]',
      )}
    />
  );
}
