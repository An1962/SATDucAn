import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { StudentImportClient } from './StudentImportClient';

export default async function AdminStudentImportPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/');

  return <StudentImportClient />;
}
