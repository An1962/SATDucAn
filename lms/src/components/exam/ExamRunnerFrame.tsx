'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { WatermarkOverlay } from '@/components/WatermarkOverlay';

export interface RunnerPayload {
  attemptId: string;
  assignmentId: string;
  answerPolicy: string;
  mode: 'exam' | 'review';
  moduleIndex?: number;
  hasNextModule?: boolean;
  config: {
    title: string;
    section: string;
    timeLimit: number;
    logoUrl: string;
  };
  questions: unknown[];
  savedAttempt: Record<string, unknown>;
}

export function ExamRunnerFrame({
  payload,
  watermarkText,
}: {
  payload: RunnerPayload;
  watermarkText?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    function reportFailure() {
      iframeRef.current?.contentWindow?.postMessage({ type: 'SAT_LMS_SAVE_FAILED' }, window.location.origin);
    }

    function handleMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== window.location.origin) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'SAT_LMS_READY') {
        iframeRef.current?.contentWindow?.postMessage(
          {
            type: 'SAT_LMS_INIT',
            payload: {
              ...payload,
              desmosApiKey: process.env.NEXT_PUBLIC_DESMOS_API_KEY || '',
            },
          },
          window.location.origin,
        );
      } else if (msg.type === 'SAT_LMS_PROGRESS' && msg.payload) {
        fetch(`/api/attempts/${payload.attemptId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg.payload),
        }).catch(() => {});
      } else if (msg.type === 'SAT_LMS_NEXT_MODULE' && msg.payload) {
        fetch(`/api/attempts/${payload.attemptId}/next-module`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg.payload),
        })
          .then((r) => {
            if (!r.ok) throw new Error('Không lưu được bài làm.');
            return r.json();
          })
          .then((data) => {
            if (data.runnerPayload) {
              iframeRef.current?.contentWindow?.postMessage(
                { type: 'SAT_LMS_INIT', payload: data.runnerPayload },
                window.location.origin,
              );
            }
          })
          .catch(reportFailure);
      } else if (msg.type === 'SAT_LMS_SUBMIT' && msg.payload) {
        fetch(`/api/attempts/${payload.attemptId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg.payload),
        })
          .then((r) => {
            if (!r.ok) throw new Error('Không lưu được bài làm.');
            return r.json();
          })
          .then((graded) => {
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'SAT_LMS_GRADED', payload: graded },
              window.location.origin,
            );
          })
          .catch(reportFailure);
      } else if (msg.type === 'SAT_LMS_EXIT') {
        if (msg.payload && payload.mode === 'exam') {
          fetch(`/api/attempts/${payload.attemptId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg.payload),
          }).finally(() => {
            router.push('/student');
            router.refresh();
          });
        } else {
          router.push('/student');
          router.refresh();
        }
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [payload, router]);

  return (
    <div className="relative w-full h-screen overflow-hidden">
      <iframe
        ref={iframeRef}
        src="/runner/index.html?lms=1"
        title="SAT Bluebook Runner"
        className="w-full h-screen border-0 block"
      />
      {watermarkText && <WatermarkOverlay text={watermarkText} />}
    </div>
  );
}
