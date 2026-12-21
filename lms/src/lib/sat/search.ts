export const fields = {
  prompt: ['stimulusHtml', 'stemHtml'],
  options: ['optionsJson'],
  answer: ['correctAnswer'],
  solution: ['explPassageHtml', 'explAnswerHtml'],
  skill: ['skill'],
} as const;
export function searchable(value: string) {
  return value
    .replace(/<svg\b[\s\S]*?<\/svg>|<\/?[a-z][\w:-]*(?:\s[^<>]*)?\/?>/gi, '')
    .replace(/&(?:amp;)*lt;/gi, '<')
    .replace(/&(?:amp;)*gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\\(?:left|right|displaystyle|,|;|!)/g, '')
    .replace(/\\(?:d?frac)\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '$1/$2')
    .replace(/\\(?:cdot|times)|[×·]/g, '*')
    .replace(/\\leq?|≤/g, '<=')
    .replace(/\\geq?|≥/g, '>=')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/[–−]/g, '-')
    .replace(/[\s\${}]/g, '')
    .toLowerCase();
}
