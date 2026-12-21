import { prisma } from '@/lib/db';
import { Landing } from '@/components/Landing';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <Landing
        initial={JSON.parse(
          (await prisma.systemSetting.findUnique({ where: { key: 'landing' } }))?.value || '[]',
        )}
      />
    );
  }
  if (user.role === 'student') {
    redirect('/student');
  }
  redirect('/admin/classes');
}
