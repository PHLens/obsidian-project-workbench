export interface MarkdownLine { text: string; raw: string; start: number; end: number; line: number; plain: boolean; outside: boolean; openAfter: boolean; }
export function scanMarkdownLines(content: string, frontmatter = true): MarkdownLine[] {
  let offset = 0, fence = '', comment = false, yaml = frontmatter && (content.startsWith('---\n') || content.startsWith('---\r\n'));
  return (content.match(/[^\n]*(?:\n|$)/g) ?? []).filter(Boolean).map((raw, line) => {
    const text = raw.replace(/\r?\n$/, '');
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    const outside = !yaml && !fence && !comment;
    const plain = outside && !marker && !/^\s*<!--/.test(text);
    if (yaml) { if (line > 0 && /^---[ \t]*$/.test(text)) yaml = false; }
    else if (!comment && marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = '';
    } else if (!fence && (comment || /^\s*<!--/.test(text))) comment = !text.includes('-->');
    const start = offset; offset += raw.length;
    return { text, raw, start, end: offset, line, plain, outside, openAfter: !!fence || comment || yaml };
  });
}

export const markdownHeading = (row: MarkdownLine) => row.plain ? /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/.exec(row.text) : null;
export const markdownHeadingText = (match: RegExpExecArray) => match[2].replace(/[ \t]+#+[ \t]*$/, '');
export const normalizeMarkdownText = (value: string) => value.replace(/\r\n?/g, '\n').replace(/^(?:[ \t]*\n)+/, '').replace(/(?:\n[ \t]*)+$/, '');
export function nestMarkdownHeadings(value: string, minimum: number): string {
  const rows = scanMarkdownLines(normalizeMarkdownText(value), false);
  if (rows.at(-1)?.openAfter) throw new Error('代码块或注释尚未闭合。');
  const levels = rows.flatMap(row => { const match = markdownHeading(row); return match ? [match[1].length] : []; });
  const shift = Math.max(0, minimum - Math.min(minimum, ...levels));
  return rows.map(row => row.plain ? row.raw.replace(/^( {0,3})(#{1,6})(?=[ \t])/, (_match, spaces: string, hashes: string) => spaces + '#'.repeat(Math.min(6, hashes.length + shift))) : row.raw).join('');
}
export function ownedMarkdownBlock(raw: string, start: string, end: string, frontmatter = false): { start: number; end: number; body: string } | undefined {
  const rows = scanMarkdownLines(raw, frontmatter), starts = rows.filter(row => row.outside && row.text.trim() === start), ends = rows.filter(row => row.outside && row.text.trim() === end);
  if (!starts.length && !ends.length) return undefined;
  if (starts.length !== 1 || ends.length !== 1 || starts[0].end > ends[0].start) throw new Error('管理区块不完整或重复，请先检查原文。');
  return { start: starts[0].start, end: ends[0].end, body: raw.slice(starts[0].end, ends[0].start) };
}
export function readMarkdownFields<K extends string>(raw: string, level: number, labels: ReadonlyArray<readonly [K, string]>): Partial<Record<K, string>> {
  const rows = scanMarkdownLines(raw, false), result: Partial<Record<K, string>> = {};
  for (let index = 0; index < rows.length; index++) {
    const match = markdownHeading(rows[index]); if (!match || match[1].length !== level) continue;
    const key = labels.find(([, label]) => label === markdownHeadingText(match))?.[0]; if (!key) continue;
    let end = raw.length;
    for (const next of rows.slice(index + 1)) { const boundary = markdownHeading(next); if (boundary && boundary[1].length <= level) { end = next.start; break; } }
    result[key] = normalizeMarkdownText(raw.slice(rows[index].end, end));
  }
  return result;
}
