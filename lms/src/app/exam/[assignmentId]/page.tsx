'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ExamRunnerFrame, type RunnerPayload } from '@/components/exam/ExamRunnerFrame';

export default function ExamRunnerPage() {
  const params = useParams<{ assignmentId: string }>();
  const searchParams = useSearchParams();
  const reviewAttemptId = searchParams.get('reviewAttemptId');
  const router = useRouter();
  const [payload, setPayload] = useState<RunnerPayload | null>(null);
  const [watermarkText, setWatermarkText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function startOrResume() {
      setError('');
      setPayload(null);
      const [meRes, attRes] = await Promise.all([
        fetch('/api/auth/me'),
        reviewAttemptId
          ? fetch(`/api/attempts/${encodeURIComponent(reviewAttemptId)}`)
          : fetch('/api/attempts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ assignmentId: params.assignmentId }),
            }),
      ]);
      if (!active) return;
      if (attRes.status === 401) {
        router.replace('/login');
        return;
      }
      if (meRes.ok) {
        const me = await meRes.json();
        if (me.user) setWatermarkText(`${me.user.fullName} - ${me.user.email}`);
      }
      const data = await attRes.json();
      if (!attRes.ok) {
        setError(data.error || 'Không thể mở bài thi.');
        return;
      }
      if (active) setPayload(data.runnerPayload);
    }
    startOrResume().catch(() => {
      if (active) setError('Không kết nối được với máy chủ. Kiểm tra mạng rồi mở lại bài.');
    });
    return () => {
      active = false;
    };
  }, [params.assignmentId, reviewAttemptId, router]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white p-6 rounded-xl border border-red-200 max-w-md w-full text-center space-y-4">
          <p className="text-red-600 font-bold">{error}</p>
          <button
            onClick={() => router.push('/student')}
            className="px-4 py-2 rounded-lg bg-[#003366] text-white font-bold text-sm cursor-pointer"
          >
            Quay lại danh sách bài tập
          </button>
        </div>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600 font-semibold">
        Đang tải giao diện làm bài Bluebook SAT...
      </div>
    );
  }

  return <ExamRunnerFrame payload={payload} watermarkText={watermarkText} />;
}
