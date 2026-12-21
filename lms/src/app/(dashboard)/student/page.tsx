import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { StudentHomeClient } from './StudentHomeClient';

export default async function StudentPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  return (
    <>
      {process.env.HOMEWORK_SHEET_ID && (
        <a
          className="quiet mb-4"
          target="_blank"
          rel="noopener noreferrer"
          href={'https://docs.google.com/spreadsheets/d/' + process.env.HOMEWORK_SHEET_ID + '/edit#gid=0'}
        >
          Xem lịch BTVN tuần ↗
        </a>
      )}
      <StudentHomeClient />
    </>
  );
}
