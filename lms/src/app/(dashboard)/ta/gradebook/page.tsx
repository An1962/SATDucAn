import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

export default async function GradebookIndexPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'student') redirect('/student');

  const firstClass = await prisma.class.findFirst({
    where: { status: 'active' },
    orderBy: { createdAt: 'desc' },
  });
  if (!firstClass) {
    redirect('/admin/classes');
  }
  redirect(`/ta/gradebook/${firstClass.id}`);
}
