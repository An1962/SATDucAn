'use client';

import { MathContent } from '@/components/MathContent';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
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

// The runner is a same-origin legacy iframe. Render through the React preview
// before handing the DOM back to the runner's highlighter and review tools.
function installRunnerMath(frame: HTMLIFrameElement) {
  const doc = frame.contentDocument;
  const target = frame.contentWindow as
    (Window & { setMathContent?: (el: string | HTMLElement, source: string) => Promise<void> }) | null;
  if (!doc || !target || doc.getElementById('lms-math-css')) return;
  const style = doc.createElement('style');
  style.id = 'lms-math-css';
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (/katex|math-content/i.test(rule.cssText))
        style.textContent +=
          rule.cssText.replace(
            /url\(["']?([^"')]+)["']?\)/g,
            (_, path) => 'url("' + new URL(path, sheet.href || location.href).href + '")',
          ) + '\n';
    }
  }
  doc.head.appendChild(style);
  target.setMathContent = async (el, source) => {
    const root = typeof el === 'string' ? doc.querySelector(el) : el;
    if (!root) return;
    const holder = document.createElement('div'),
      tree = createRoot(holder);
    flushSync(() => tree.render(<MathContent html={String(source || '')} className="tex2jax_ignore" />));
    root.replaceChildren(...Array.from(holder.childNodes, (n) => doc.importNode(n, true)));
    tree.unmount();
  };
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
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== window.location.origin)
        return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'SAT_LMS_READY') {
        if (iframeRef.current) installRunnerMath(iframeRef.current);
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
