'use client';

import { MathContent } from '@/components/MathContent';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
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
  const [unsaved, showWarning] = useState(false);

  useEffect(() => {
    let graded = payload.mode === 'review';
    let pending = Promise.resolve(true);
    function save(snapshot: unknown) {
      pending = pending.then(async () => {
        try {
          const res = await fetch('/api/attempts/' + payload.attemptId, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(snapshot),
            signal: AbortSignal.timeout(12000),
          });
          if (!res.ok) throw Error();
          showWarning(false);
          return true;
        } catch {
          showWarning(true);
          return false;
        }
      });
      return pending;
    }
    function reportFailure() {
      iframeRef.current?.contentWindow?.postMessage({ type: 'SAT_LMS_SAVE_FAILED' }, window.location.origin);
    }

    async function handleMessage(event: MessageEvent) {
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
        if (!graded) void save(msg.payload);
      } else if (msg.type === 'SAT_LMS_NEXT_MODULE' && msg.payload) {
        await pending;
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
        await pending;
        fetch(`/api/attempts/${payload.attemptId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg.payload),
        })
          .then((r) => {
            if (!r.ok) throw new Error('Không lưu được bài làm.');
            return r.json();
          })
          .then((result) => {
            graded = true;
            showWarning(false);
            iframeRef.current?.contentWindow?.postMessage(
              { type: 'SAT_LMS_GRADED', payload: result },
              window.location.origin,
            );
          })
          .catch(reportFailure);
      } else if (msg.type === 'SAT_LMS_EXIT') {
        if (msg.payload && !graded) {
          void save(msg.payload).then((ok) => {
            if (ok) {
              router.push('/student');
              router.refresh();
            } else {
              iframeRef.current?.contentWindow?.postMessage(
                { type: 'SAT_LMS_EXIT_FAILED' },
                window.location.origin,
              );
            }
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
      {unsaved && (
        <div
          role="alert"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-50 bg-red-800 text-white p-2 text-sm rounded-b-xl"
        >
          Chưa lưu được tiến độ. Giữ trang mở và kiểm tra kết nối.
        </div>
      )}
      {watermarkText && <WatermarkOverlay text={watermarkText} />}
    </div>
  );
}
