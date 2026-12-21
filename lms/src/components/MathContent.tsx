'use client';

import { useMemo } from 'react';
import { sanitizeHTML } from '@/lib/sat/sanitizer';
import { renderMathInHtml } from '@/lib/sat/math-render';

export function MathContent({ html, className = '' }: { html: string; className?: string }) {
  const rendered = useMemo(() => renderMathInHtml(sanitizeHTML(html)), [html]);

  return <div className={'math-content ' + className} dangerouslySetInnerHTML={{ __html: rendered }} />;
}
