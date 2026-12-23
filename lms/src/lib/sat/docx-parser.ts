import JSZip from 'jszip';
import { storeMediaBuffer } from '@/lib/sat/media';

export interface DocxParsedQuestion {
  id: string;
  sourceNumber: string;
  type: 'mcq' | 'spr';
  skill: string;
  difficulty: '' | 'easy' | 'medium' | 'hard';
  stimulus: string;
  stem: string;
  options: { A: string; B: string; C: string; D: string };
  correct: string;
  explPassage: string;
  explAnswer: string;
}

export interface DocxParseResult {
  questions: DocxParsedQuestion[];
  warnings: string[];
  stats: {
    total: number;
    mcq: number;
    spr: number;
    withAnswers: number;
    withExplanations: number;
    imagesExtracted: number;
  };
}

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<XmlNode | string>;
}

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Minimal, fast XML tree parser sufficient for WordprocessingML (document.xml).
 */
function parseXml(xml: string): XmlNode {
  const root: XmlNode = { tag: '__root__', attrs: {}, children: [] };
  const stack: XmlNode[] = [root];
  const tokenRe = /<(\/?)([a-zA-Z0-9_:-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(xml))) {
    if (m[5] !== undefined) {
      const text = decodeXmlEntities(m[5]);
      if (text) stack[stack.length - 1].children.push(text);
      continue;
    }

    const isClosing = m[1] === '/';
    const tag = m[2];
    const attrStr = m[3] || '';
    const isSelfClosing = m[4] === '/';

    if (tag.startsWith('?') || tag.startsWith('!')) continue;

    if (isClosing) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const attrs: Record<string, string> = {};
    const attrRe = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let am: RegExpExecArray | null;
    while ((am = attrRe.exec(attrStr))) {
      attrs[am[1]] = decodeXmlEntities(am[2] ?? am[3] ?? '');
    }

    const node: XmlNode = { tag, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!isSelfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function findChildren(node: XmlNode, tag: string): XmlNode[] {
  return node.children.filter((c): c is XmlNode => typeof c !== 'string' && c.tag === tag);
}

function findChild(node: XmlNode, tag: string): XmlNode | undefined {
  return node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === tag);
}

function findDescendant(node: XmlNode, tag: string): XmlNode | undefined {
  for (const c of node.children) {
    if (typeof c === 'string') continue;
    if (c.tag === tag) return c;
    const found = findDescendant(c, tag);
    if (found) return found;
  }
  return undefined;
}

function findDescendants(node: XmlNode, tag: string, out: XmlNode[] = []): XmlNode[] {
  for (const c of node.children) {
    if (typeof c === 'string') continue;
    if (c.tag === tag) out.push(c);
    findDescendants(c, tag, out);
  }
  return out;
}

function collectText(node: XmlNode): string {
  let out = '';
  for (const c of node.children) {
    if (typeof c === 'string') out += c;
    else out += collectText(c);
  }
  return out;
}

function mapMathSymbols(text: string): string {
  return text
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/≠/g, '\\ne ')
    .replace(/±/g, '\\pm ')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/·/g, '\\cdot ')
    .replace(/π/g, '\\pi ')
    .replace(/⟹/g, '\\Rightarrow ')
    .replace(/⇒/g, '\\Rightarrow ')
    .replace(/≈/g, '\\approx ')
    .replace(/∞/g, '\\infty ')
    .replace(/°/g, '^\\circ ');
}

function ommlToLatex(node: XmlNode): string {
  switch (node.tag) {
    case 'm:oMathPara': {
      const maths = findChildren(node, 'm:oMath');
      return maths.map(ommlToLatex).join(' \\\\ ');
    }
    case 'm:oMath': {
      return node.children
        .filter((c): c is XmlNode => typeof c !== 'string')
        .map(ommlToLatex)
        .join('');
    }
    case 'm:r': {
      const tNodes = findChildren(node, 'm:t');
      return mapMathSymbols(tNodes.map(collectText).join(''));
    }
    case 'm:t':
      return mapMathSymbols(collectText(node));
    case 'm:f': {
      const num = findChild(node, 'm:num');
      const den = findChild(node, 'm:den');
      return `\\frac{${num ? ommlChildrenLatex(num) : ''}}{${den ? ommlChildrenLatex(den) : ''}}`;
    }
    case 'm:sSup': {
      const e = findChild(node, 'm:e');
      const sup = findChild(node, 'm:sup');
      return `{${e ? ommlChildrenLatex(e) : ''}}^{${sup ? ommlChildrenLatex(sup) : ''}}`;
    }
    case 'm:sSub': {
      const e = findChild(node, 'm:e');
      const sub = findChild(node, 'm:sub');
      return `{${e ? ommlChildrenLatex(e) : ''}}_{${sub ? ommlChildrenLatex(sub) : ''}}`;
    }
    case 'm:sSubSup': {
      const e = findChild(node, 'm:e');
      const sub = findChild(node, 'm:sub');
      const sup = findChild(node, 'm:sup');
      return `{${e ? ommlChildrenLatex(e) : ''}}_{${sub ? ommlChildrenLatex(sub) : ''}}^{${sup ? ommlChildrenLatex(sup) : ''}}`;
    }
    case 'm:rad': {
      const deg = findChild(node, 'm:deg');
      const e = findChild(node, 'm:e');
      const degText = deg ? ommlChildrenLatex(deg).trim() : '';
      const eText = e ? ommlChildrenLatex(e) : '';
      return degText ? `\\sqrt[${degText}]{${eText}}` : `\\sqrt{${eText}}`;
    }
    case 'm:d': {
      const pr = findChild(node, 'm:dPr');
      const beg = findChild(pr || node, 'm:begChr')?.attrs['m:val'] ?? '(';
      const end = findChild(pr || node, 'm:endChr')?.attrs['m:val'] ?? ')';
      const es = findChildren(node, 'm:e').map(ommlChildrenLatex).join(', ');
      const left = beg === '{' ? '\\{' : beg === '' ? '.' : beg;
      const right = end === '}' ? '\\}' : end === '' ? '.' : end;
      return `\\left${left}${es}\\right${right}`;
    }
    case 'm:bar': {
      const e = findChild(node, 'm:e');
      return `\\overline{${e ? ommlChildrenLatex(e) : ''}}`;
    }
    case 'm:acc': {
      const e = findChild(node, 'm:e');
      return `\\hat{${e ? ommlChildrenLatex(e) : ''}}`;
    }
    case 'm:nary': {
      const pr = findChild(node, 'm:naryPr');
      const chr = findChild(pr || node, 'm:chr')?.attrs['m:val'] ?? '∑';
      const sub = findChild(node, 'm:sub');
      const sup = findChild(node, 'm:sup');
      const e = findChild(node, 'm:e');
      const sym = chr === '∫' ? '\\int' : chr === '∏' ? '\\prod' : '\\sum';
      const subTex = sub ? `_{${ommlChildrenLatex(sub)}}` : '';
      const supTex = sup ? `^{${ommlChildrenLatex(sup)}}` : '';
      return `${sym}${subTex}${supTex} ${e ? ommlChildrenLatex(e) : ''}`;
    }
    case 'm:eqArr': {
      const rows = findChildren(node, 'm:e').map(ommlChildrenLatex);
      return `\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`;
    }
    case 'm:m': {
      const rows = findChildren(node, 'm:mr').map((mr) =>
        findChildren(mr, 'm:e').map(ommlChildrenLatex).join(' & '),
      );
      return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
    }
    case 'm:func': {
      const fName = findChild(node, 'm:fName');
      const e = findChild(node, 'm:e');
      return `${fName ? ommlChildrenLatex(fName) : ''}(${e ? ommlChildrenLatex(e) : ''})`;
    }
    default:
      return ommlChildrenLatex(node);
  }
}

function ommlChildrenLatex(node: XmlNode): string {
  return node.children
    .filter((c): c is XmlNode => typeof c !== 'string')
    .map(ommlToLatex)
    .join('');
}

interface ExtractedBlock {
  kind: 'p' | 'table';
  plainText: string;
  html: string;
  underlinedOptionLetter: 'A' | 'B' | 'C' | 'D' | null;
}

export async function parseDocxBuffer(buffer: Buffer, preview = false): Promise<DocxParseResult> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('File .docx không hợp lệ (thiếu word/document.xml).');
  }

  // 1. Parse relationships for embedded images
  const relMap = new Map<string, string>();
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    const relsXml = await relsFile.async('string');
    const relsRoot = parseXml(relsXml);
    for (const rel of findDescendants(relsRoot, 'Relationship')) {
      const id = rel.attrs.Id;
      const target = rel.attrs.Target;
      if (id && target) {
        relMap.set(id, target.replace(/^\/?word\//, ''));
      }
    }
  }

  const uploadedImageCache = new Map<string, string>();
  let imagesExtracted = 0;

  async function resolveImageUrl(rId: string): Promise<string | null> {
    if (uploadedImageCache.has(rId)) return uploadedImageCache.get(rId)!;
    const relTarget = relMap.get(rId);
    if (!relTarget) return null;
    const mediaPath = relTarget.startsWith('word/') ? relTarget : `word/${relTarget}`;
    const imgFile = zip.file(mediaPath);
    if (!imgFile) return null;

    const ext = mediaPath.split('.').pop()?.toLowerCase() || 'png';
    const mime = MIME_BY_EXT[ext] || 'image/png';
    const imgBuf = await imgFile.async('nodebuffer');
    const url = preview
      ? 'data:' + mime + ';base64,' + imgBuf.toString('base64')
      : (await storeMediaBuffer(imgBuf, ext, mime)).url;
    uploadedImageCache.set(rId, url);
    imagesExtracted++;
    return url;
  }

  async function extractParagraph(pNode: XmlNode): Promise<ExtractedBlock> {
    let plain = '';
    let html = '';
    let underlinedOptionLetter: 'A' | 'B' | 'C' | 'D' | null = null;
    let firstOptionPrefixChecked = false;

    for (const child of pNode.children) {
      if (typeof child === 'string') continue;

      if (child.tag === 'm:oMathPara') {
        const tex = ommlToLatex(child).trim();
        if (tex) {
          plain += ` $$${tex}$$ `;
          html += ` $$${escapeHtml(tex)}$$ `;
        }
        continue;
      }

      if (child.tag === 'm:oMath') {
        const tex = ommlToLatex(child).trim();
        if (tex) {
          plain += `$${tex}$`;
          html += `$${escapeHtml(tex)}$`;
        }
        continue;
      }

      if (child.tag === 'w:hyperlink') {
        const innerRuns = findChildren(child, 'w:r');
        for (const r of innerRuns) {
          const t = findDescendants(r, 'w:t').map(collectText).join('');
          plain += t;
          html += escapeHtml(t);
        }
        continue;
      }

      if (child.tag !== 'w:r') continue;

      const rPr = findChild(child, 'w:rPr');
      const isBold = Boolean(rPr && findChild(rPr, 'w:b') && findChild(rPr, 'w:b')?.attrs['w:val'] !== '0');
      const isItalic = Boolean(rPr && findChild(rPr, 'w:i') && findChild(rPr, 'w:i')?.attrs['w:val'] !== '0');
      const uNode = rPr ? findChild(rPr, 'w:u') : undefined;
      const isUnderline = Boolean(uNode && uNode.attrs['w:val'] !== 'none');

      // Check for embedded images inside run
      const blips = findDescendants(child, 'a:blip');
      for (const blip of blips) {
        const rId = blip.attrs['r:embed'] || blip.attrs['r:link'];
        if (rId) {
          const url = await resolveImageUrl(rId);
          if (url) {
            html += `<img src="${escapeHtml(url)}" alt="SAT Figure" class="max-w-full my-2 rounded" />`;
          }
        }
      }
      const vmlImgs = findDescendants(child, 'v:imagedata');
      for (const vImg of vmlImgs) {
        const rId = vImg.attrs['r:id'];
        if (rId) {
          const url = await resolveImageUrl(rId);
          if (url) {
            html += `<img src="${escapeHtml(url)}" alt="SAT Figure" class="max-w-full my-2 rounded" />`;
          }
        }
      }

      // Tabs & breaks & text
      let runText = '';
      for (const rc of child.children) {
        if (typeof rc === 'string') continue;
        if (rc.tag === 'w:t') runText += collectText(rc);
        else if (rc.tag === 'w:tab') runText += ' ';
        else if (rc.tag === 'w:br') runText += '\n';
      }

      if (runText) {
        // Detect underlined option letter at the start of paragraph (e.g. <u>C.</u> or <u>C</u>)
        if (!firstOptionPrefixChecked && plain.trim() === '' && runText.trim()) {
          const optMatch = /^\s*([A-D])\s*[.):]?/.exec(runText);
          if (optMatch && isUnderline) {
            underlinedOptionLetter = optMatch[1] as 'A' | 'B' | 'C' | 'D';
          }
          firstOptionPrefixChecked = true;
        }

        plain += runText;
        let seg = escapeHtml(runText).replace(/\n/g, '<br>');
        if (isBold) seg = `<strong>${seg}</strong>`;
        if (isItalic) seg = `<em>${seg}</em>`;
        if (isUnderline) seg = `<u>${seg}</u>`;
        html += seg;
      }
    }

    return {
      kind: 'p',
      plainText: plain.replace(/\u00a0/g, ' ').trim(),
      html: html ? `<p>${html}</p>` : '',
      underlinedOptionLetter,
    };
  }

  async function extractTable(tblNode: XmlNode): Promise<ExtractedBlock> {
    const rows = findChildren(tblNode, 'w:tr');
    const rowHtmls: string[] = [];
    const plainRows: string[] = [];

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const cells = findChildren(rows[rIdx], 'w:tc');
      const cellHtmls: string[] = [];
      const cellPlains: string[] = [];
      for (const cell of cells) {
        const ps = findChildren(cell, 'w:p');
        const pResults = await Promise.all(ps.map(extractParagraph));
        const cellInnerHtml = pResults.map((p) => p.html).join('');
        const cellPlain = pResults.map((p) => p.plainText).join(' ');
        const tag = rIdx === 0 ? 'th' : 'td';
        cellHtmls.push(`<${tag}>${cellInnerHtml}</${tag}>`);
        cellPlains.push(cellPlain);
      }
      rowHtmls.push(`<tr>${cellHtmls.join('')}</tr>`);
      plainRows.push(cellPlains.join(' | '));
    }

    const head =
      rowHtmls.length > 1
        ? `<thead>${rowHtmls[0]}</thead><tbody>${rowHtmls.slice(1).join('')}</tbody>`
        : `<tbody>${rowHtmls.join('')}</tbody>`;
    return {
      kind: 'table',
      plainText: plainRows.join('\n'),
      html: `<table class="da-imported-table">${head}</table>`,
      underlinedOptionLetter: null,
    };
  }

  const docXml = await docFile.async('string');
  const root = parseXml(docXml);
  const body = findDescendant(root, 'w:body');
  if (!body) {
    throw new Error('Không tìm thấy w:body trong word/document.xml.');
  }

  const blocks: ExtractedBlock[] = [];
  for (const child of body.children) {
    if (typeof child === 'string') continue;
    if (child.tag === 'w:p') {
      const b = await extractParagraph(child);
      if (b.plainText || b.html) blocks.push(b);
    } else if (child.tag === 'w:tbl') {
      blocks.push(await extractTable(child));
    }
  }

  // 2. Assemble Questions & Solutions (split at standalone "Lời giải:" section)
  const HEADER_RE = /^(?:Câu|Cau|Question)\s+(\d+)\s*[:.)\-–—]\s*(.*)$/iu;
  const SOL_SECTION_RE =
    /^(?:(?:Phần\s+)?(?:Đáp\s*án\s*(?:&|và)\s*)?(?:Lời\s+giải|Loi\s+giai|Hướng\s+dẫn\s+giải|Huong\s+dan\s+giai)(?:\s+chi\s+tiết)?|Explanation|Solutions?)\s*:?\s*$/iu;
  const OPTION_RE = /^([A-D])\s*[.):]\s*(.*)$/u;
  const ANSWER_RE = /^(?:Đáp\s*án(?:\s*đúng)?|Dap\s*an|Correct\s*answer|Answer)\s*:\s*(.*)$/iu;
  const SKILL_RE = /^\[Phân\s*loại\]\s*(.+)$/iu;

  const questions: DocxParsedQuestion[] = [];
  const questionByNum = new Map<string, DocxParsedQuestion>();
  const warnings: string[] = [];

  let inSolutions = false;
  let currentQ:
    (DocxParsedQuestion & { _bodyHtmls: string[]; _bodyPlains: string[]; _hasOptions: boolean }) | null =
    null;
  let currentSolQ: DocxParsedQuestion | null = null;

  function finalizeQuestion(q: NonNullable<typeof currentQ>) {
    // Split _bodyHtmls into stimulus + stem (if multiple blocks, earlier go to stimulus, last text goes to stem)
    if (q._bodyHtmls.length === 1) {
      q.stem = q._bodyHtmls[0];
    } else if (q._bodyHtmls.length > 1) {
      q.stimulus = q._bodyHtmls.slice(0, -1).join('');
      q.stem = q._bodyHtmls[q._bodyHtmls.length - 1];
    }
    const clean: DocxParsedQuestion = {
      id: q.id,
      sourceNumber: q.sourceNumber,
      type: q.type,
      skill: q.skill,
      difficulty: q.difficulty,
      stimulus: q.stimulus,
      stem: q.stem,
      options: q.options,
      correct: q.correct,
      explPassage: q.explPassage,
      explAnswer: q.explAnswer,
    };
    questions.push(clean);
    questionByNum.set(clean.sourceNumber, clean);
  }

  for (const blk of blocks) {
    if (!inSolutions && blk.kind === 'p' && SOL_SECTION_RE.test(blk.plainText)) {
      if (currentQ) {
        finalizeQuestion(currentQ);
        currentQ = null;
      }
      inSolutions = true;
      continue;
    }

    if (!inSolutions) {
      const hm = blk.kind === 'p' ? HEADER_RE.exec(blk.plainText) : null;
      if (hm) {
        if (currentQ) finalizeQuestion(currentQ);
        const num = hm[1];
        // Strip leading "Câu N:" from HTML cleanly
        const strippedHtml = blk.html.replace(
          /^(<p>(?:\s*<[^>]+>)*\s*)(?:Câu|Cau|Question)\s+\d+\s*[:.)\-–—]\s*/iu,
          '$1',
        );
        currentQ = {
          id: `docx-q${num}-${Date.now().toString(36)}`,
          sourceNumber: num,
          type: 'spr',
          skill: '',
          difficulty: '',
          stimulus: '',
          stem: '',
          options: { A: '', B: '', C: '', D: '' },
          correct: '',
          explPassage: '',
          explAnswer: '',
          _bodyHtmls: hm[2].trim() ? [strippedHtml] : [],
          _bodyPlains: hm[2].trim() ? [hm[2].trim()] : [],
          _hasOptions: false,
        };
        continue;
      }

      if (!currentQ) continue;

      if (blk.kind === 'p') {
        const am = ANSWER_RE.exec(blk.plainText);
        if (am) {
          if (!currentQ._hasOptions) currentQ.type = 'spr';
          currentQ.correct = am[1].trim();
          continue;
        }

        const om = OPTION_RE.exec(blk.plainText);
        if (om) {
          const letter = om[1] as 'A' | 'B' | 'C' | 'D';
          currentQ.type = 'mcq';
          currentQ._hasOptions = true;
          let optHtml = blk.html
            .replace(/^<p><u>([A-D][.):]?)<\/u>/, '<p>$1')
            .replace(/^(<p>(?:\s*<[^>]+>)*\s*)[A-D]\s*[.):]\s*(?:<\/u>\s*)?/u, '$1');
          if (blk.underlinedOptionLetter === letter) {
            currentQ.correct = letter;
            // Strip answer-key underline so students never see underlined correct choices
            optHtml = optHtml.replace(/<\/?u\b[^>]*>/gi, '');
          }
          currentQ.options[letter] = optHtml;
          continue;
        }
      }

      // Otherwise part of stimulus/stem (including tables & images)
      if (!currentQ._hasOptions) {
        currentQ._bodyHtmls.push(blk.html);
        currentQ._bodyPlains.push(blk.plainText);
      }
    } else {
      // Solutions mode
      const hm = blk.kind === 'p' ? HEADER_RE.exec(blk.plainText) : null;
      if (hm) {
        const num = hm[1];
        currentSolQ = questionByNum.get(num) || null;
        if (currentSolQ && hm[2].trim()) {
          const sm = SKILL_RE.exec(hm[2].trim());
          if (sm) {
            currentSolQ.skill = sm[1].trim().slice(0, 80);
          } else {
            currentSolQ.explAnswer += blk.html;
          }
        }
        continue;
      }

      if (currentSolQ) {
        const skill = SKILL_RE.exec(blk.plainText);
        if (skill) currentSolQ.skill = skill[1].trim().slice(0, 80);
        else currentSolQ.explAnswer += blk.html;
      }
    }
  }

  if (currentQ) finalizeQuestion(currentQ);

  if (!questions.length) {
    warnings.push('Không tìm thấy câu hỏi nào bắt đầu bằng "Câu 1:" hoặc "Question 1:" trong file .docx.');
  }

  return {
    questions,
    warnings,
    stats: {
      total: questions.length,
      mcq: questions.filter((q) => q.type === 'mcq').length,
      spr: questions.filter((q) => q.type === 'spr').length,
      withAnswers: questions.filter((q) => Boolean(q.correct)).length,
      withExplanations: questions.filter((q) => Boolean(q.explAnswer)).length,
      imagesExtracted,
    },
  };
}
