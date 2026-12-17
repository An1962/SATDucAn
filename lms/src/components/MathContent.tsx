'use client';

import { useMemo } from 'react';
import { renderMathInHtml } from '@/lib/sat/math-render';

export function MathContent({
  html,
  className = '',
}: {
  html: string;
  className?: string;
}) {
  const rendered = useMemo(() => renderMathInHtml(html || ''), [html]);

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  );
}
