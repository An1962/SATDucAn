import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { EndReportClient } from './EndReportClient';

export default async function StudentEndReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'ta')) {
    redirect('/login');
  }
  const { id } = await params;
  return <EndReportClient studentId={id} />;
}
