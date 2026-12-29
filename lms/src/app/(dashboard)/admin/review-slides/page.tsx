import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { ReviewSlidesClient } from './ReviewSlidesClient';

export default async function AdminReviewSlidesPage() {
  const user = await getSessionUser();
  if (!user || (user.role !== 'admin' && user.role !== 'ta')) {
    redirect('/login');
  }
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500 text-sm">Đang tải phòng trình chiếu...</div>}>
      <ReviewSlidesClient />
    </Suspense>
  );
}
