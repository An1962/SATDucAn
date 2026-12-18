import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import { parseDocxBuffer } from '../docx-parser';
import { SatParser } from '../parser';

vi.mock('../media', () => ({ storeMediaBuffer: async () => ({ url: '/qa/figure.png' }) }));

async function buildSampleDocx(): Promise<Buffer> {
  const zip = new JSZip();
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
  <w:body>
    <w:p>
      <w:r><w:t>Câu 1: The price dropped from $20 to $50? Solve </w:t></w:r>
      <m:oMath>
        <m:f><m:num><m:r><m:t>x</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f>
        <m:r><m:t>=3</m:t></m:r>
      </m:oMath>
    </w:p>
    <w:p><w:r><w:t>A. 3</w:t></w:r></w:p>
    <w:p><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>B.</w:t></w:r><w:r><w:t> 6</w:t></w:r></w:p>
    <w:p><w:r><w:t>C. 9</w:t></w:r></w:p>
    <w:p><w:r><w:t>D. 12</w:t></w:r></w:p>
    <w:p><w:r><w:t>Câu 2: What value of x satisfies 3(2x - 1) = 4x + 12?</w:t></w:r></w:p>
    <w:p><w:r><w:t>Đáp án: 15/2//7.5//7.50</w:t></w:r></w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>State</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Total</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Texas</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>9</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p><w:r><w:t>Lời giải:</w:t></w:r></w:p>
    <w:p><w:r><w:t>Câu 1: [Phân loại] Algebra — Linear Equations</w:t></w:r></w:p>
    <w:p><w:r><w:t>Lời giải chi tiết: x = 6. Chọn B.</w:t></w:r></w:p>
    <w:p><w:r><w:t>Câu 2: [Phân loại] Algebra — One Variable</w:t></w:r></w:p>
    <w:p><w:r><w:t>Mẹo bấm máy Desmos: Nhập 3(2x-1)=4x+12.</w:t></w:r></w:p>
  </w:body>
</w:document>`;

  zip.file('word/document.xml', docXml);
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('DOCX Parser (OMML, Underlined Answer Key, // SPR, Tables & Solutions)', () => {
  it('keeps long passages, inline underlining, tables, drawings and separate skill lines', async () => {
    const zip = new JSZip();
    const passage = 'A long passage about migration. '.repeat(120);
    zip.file('word/_rels/document.xml.rels', '<Relationships><Relationship Id="r1" Target="media/chart.png"/></Relationships>');
    zip.file('word/media/chart.png', Buffer.from([137, 80, 78, 71]));
    zip.file('word/document.xml', [
      '<w:document><w:body><w:p><w:r><w:t>Question 1: ' + passage + '</w:t></w:r>',
      '<w:r><w:rPr><w:u/></w:rPr><w:t>migrate</w:t></w:r></w:p>',
      '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Distance</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
      '<w:p><w:r><w:drawing><a:blip r:embed="r1"/></w:drawing></w:r></w:p>',
      '<w:p><w:r><w:t>Which word fits?</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>A. travel</w:t></w:r></w:p><w:p><w:r><w:t>Answer: A</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>Lời giải:</w:t></w:r></w:p><w:p><w:r><w:t>Câu 1:</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>[Phân loại] Words in Context</w:t></w:r></w:p></w:body></w:document>',
    ].join(''));
    const result = await parseDocxBuffer(await zip.generateAsync({ type: 'nodebuffer' }));
    const [question] = result.questions;
    expect(question).toMatchObject({ type: 'mcq', correct: 'A', skill: 'Words in Context' });
    expect(question.stimulus).toContain(passage.trim());
    expect(question.stimulus).toContain('<u>migrate</u>');
    expect(question.stimulus).toContain('<table');
    expect(question.stimulus).toContain('/qa/figure.png');
    expect(question.stem).toContain('Which word fits?');
  });

  it('parses MCQ with underlined answer letter, OMML fraction, SPR with //, and Lời giải section', async () => {
    const buf = await buildSampleDocx();
    const res = await parseDocxBuffer(buf);

    expect(res.stats.total).toBe(2);
    expect(res.stats.mcq).toBe(1);
    expect(res.stats.spr).toBe(1);
    expect(res.stats.withAnswers).toBe(2);
    expect(res.stats.withExplanations).toBe(2);

    const q1 = res.questions[0];
    expect(q1.correct).toBe('B');
    expect(q1.stem).toContain('$\\frac{x}{2}=3$');
    expect(q1.skill).toBe('Algebra — Linear Equations');
    expect(q1.explAnswer).toContain('Chọn B');

    const q2 = res.questions[1];
    expect(q2.type).toBe('spr');
    expect(q2.correct).toBe('15/2//7.5//7.50');
    expect(q2.skill).toBe('Algebra — One Variable');
    expect(q2.explAnswer).toContain('Desmos');

    expect(SatParser.grade({ type: 'spr', correct: q2.correct }, '7.5')).toBe('correct');
    expect(SatParser.grade({ type: 'spr', correct: q2.correct }, '15/2')).toBe('correct');
  });
});
