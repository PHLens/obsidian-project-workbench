import type { VaultFile } from './types';
import { normalizeLink } from './types';

export interface ProgressReference { path: string; title: string; }
export interface ProgressDraft {
  id: string; date: string; time: string; title: string; body: string;
  project?: ProgressReference; problem?: ProgressReference;
}
export interface ProgressEntry {
  id?: string; date?: string; time?: string; title: string; body: string; heading: string;
  path: string; line: number; start: number; end: number; links: string[];
  projectPath?: string; problemPath?: string; explicitAssociations: boolean;
}
interface Line { text: string; raw: string; start: number; end: number; line: number; plain: boolean; openAfter: boolean; }
interface Section { start: number; end: number; name: string; }
const aliases = ['Research', 'TIL', '研究记录', 'Research Delta'];
const oneLine = (value: string) => value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
const clean = (value: string) => value.replace(/\r\n?/g, '\n').replace(/^(?:[ \t]*\n)+/, '').replace(/(?:\n[ \t]*)+$/, '');
const heading = (row: Line) => row.plain ? /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/.exec(row.text) : null;
const headingText = (match: RegExpExecArray) => match[2].replace(/[ \t]+#+[ \t]*$/, '');
const links = (text: string) => [...new Set([...lines(text).filter(row => row.plain).map(row => row.text.replace(/(`+)[\s\S]*?\1/g, '')).join('\n').matchAll(/!?\[\[([^\]\r\n]+)\]\]/g)].map(match => normalizeLink(match[0])).filter((value): value is string => !!value))];
const cache = new WeakMap<VaultFile, { content: string; section: string; entries: ProgressEntry[] }>();

function lines(content: string): Line[] {
  let offset = 0, fence = '', comment = false, yaml = content.startsWith('---\n') || content.startsWith('---\r\n');
  return (content.match(/[^\n]*(?:\n|$)/g) ?? []).filter(Boolean).map((raw, line) => {
    const text = raw.replace(/\r?\n$/, '');
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
    const plain = !yaml && !fence && !comment && !marker && !/^\s*<!--/.test(text);
    if (yaml) { if (line > 0 && /^---[ \t]*$/.test(text)) yaml = false; }
    else if (!comment && marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = '';
    } else if (!fence && (comment || /^\s*<!--/.test(text))) comment = !text.includes('-->');
    const start = offset; offset += raw.length;
    return { text, raw, start, end: offset, line, plain, openAfter: !!fence || comment || yaml };
  });
}

function sectionName(value: string): string {
  const name = value.trim();
  if (!name || /[\r\n#]/.test(name)) throw new Error('研究记录标题必须是单行标题，不包含 #。');
  return name;
}
function sectionRanges(rows: Line[], length: number, section: string): Section[] {
  const names = new Set([section, ...aliases]);
  const result: Section[] = [];
  for (let index = 0; index < rows.length; index++) {
    const match = heading(rows[index]);
    if (!match || match[1].length !== 2 || !names.has(headingText(match))) continue;
    let end = length;
    for (let next = index + 1; next < rows.length; next++) {
      const row = rows[next], boundary = heading(row);
      if (row.plain && /^> ?\[![\w-]+\][+-]? Investment[ \t]*$/i.test(row.text)) { end = row.start; break; }
      if (boundary && boundary[1].length === 3 && headingText(boundary) === 'Reference') {
        const previous = rows.slice(index + 1, next).filter(item => item.text.trim()).at(-1);
        end = previous?.plain && previous.text.trim() === '---' ? previous.start : row.start; break;
      }
      if (boundary && boundary[1].length <= 2) { end = row.start; break; }
    }
    result.push({ start: rows[index].end, end, name: headingText(match) });
  }
  return result;
}
function sectionRange(rows: Line[], length: number, section: string): Section | undefined {
  const ranges = sectionRanges(rows, length, section);
  return ranges.find(range => range.name === section) ?? ranges[0];
}
function nativeBody(body: string): string {
  const rows = lines(clean(body));
  if (rows.at(-1)?.openAfter) throw new Error('正文存在未闭合的代码块或注释，请先补齐。');
  const levels = rows.flatMap(row => { const match = heading(row); return match ? [match[1].length] : []; });
  const shift = Math.max(0, 5 - Math.min(5, ...levels));
  return rows.map(row => row.plain ? row.raw.replace(/^( {0,3})(#{1,4})(?=[ \t])/, (_match, spaces: string, hashes: string) => spaces + '#'.repeat(Math.min(6, hashes.length + shift))) : row.raw).join('');
}
function wiki(reference: ProgressReference): string {
  if (!reference.path || /[\r\n\[\]|#]/.test(reference.path)) throw new Error('关联笔记路径无法写成有效双链。');
  return '[[' + reference.path.replace(/\.md$/, '') + '|' + oneLine(reference.title).replace(/[\[\]|]/g, '') + ']]';
}
function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
}
function metadata(raw: string): Record<string, unknown> | undefined {
  const value = /^<!-- workbench-progress (\{.*\}) -->[ \t]*$/m.exec(raw)?.[1];
  try { const parsed = value ? JSON.parse(value) : undefined; return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined; } catch { return undefined; }
}

export function parseProgressEntries(file: VaultFile, section = 'Research'): ProgressEntry[] {
  const previous = cache.get(file);
  if (previous?.content === file.content && previous.section === section) return previous.entries;
  const rows = lines(file.content), ranges = sectionRanges(rows, file.content.length, section);
  const entries: ProgressEntry[] = [];
  if (!ranges.length) { cache.set(file, { content: file.content, section, entries }); return entries; }
  for (const range of ranges) {
  let group = '', current: { row: Line; text: string; level: number; group: string } | undefined;
  const finish = (end: number) => {
    if (!current) return;
    const raw = file.content.slice(current.row.start, end), meta = metadata(raw);
    let body = current.level ? raw.slice(current.row.end - current.row.start) : raw;
    body = clean(body.replace(/^<!-- workbench-progress \{.*\} -->[ \t]*\r?\n?/gm, '').replace(/^\^wb-progress-[A-Za-z0-9-]+[ \t]*\r?\n?/gm, ''));
    if (meta && typeof meta.project === 'string' && meta.project && /^项目：[ \t]*\[\[/.test(body)) {
      const first = body.split('\n')[0];
      if (normalizeLink(first) === meta.project.replace(/\.md$/, '')) body = clean(body.slice(first.length));
    }
    const time = /^(\d{2}:\d{2})/.exec(current.text)?.[1];
    const title = meta && typeof meta.title === 'string' ? meta.title : current.text.replace(/^\d{2}:\d{2}(?: \(\d+\))?(?: · )?/, '').replace(/^[-*+]\s+/, '').trim();
    const date = meta && typeof meta.date === 'string' && validDate(meta.date) ? meta.date : file.path.match(/(?:^|\/)(\d{4}-\d{2}-\d{2})\.md$/)?.[1];
    entries.push({ path: file.path, id: meta && typeof meta.id === 'string' ? meta.id : /\^(rd-[A-Za-z0-9-]+)/.exec(raw)?.[1], date, time, title, body, heading: current.level ? current.text : '', line: current.row.line, start: current.row.start, end,
      links: links(current.group + '\n' + raw), explicitAssociations: !!meta,
      projectPath: meta && typeof meta.project === 'string' && meta.project ? meta.project : undefined,
      problemPath: meta && typeof meta.problem === 'string' && meta.problem ? meta.problem : undefined });
    current = undefined;
  };
  for (const row of rows) {
    if (row.start < range.start || row.start >= range.end) continue;
    const match = heading(row), level = match?.[1].length, text = match ? headingText(match) : '';
    if (level === 3) {
      finish(row.start);
      if (/^\[\[[^\]\r\n]+\]\]$/.test(text) || text === 'Research notes') { group = text; continue; }
      group = ''; current = { row, text, level: 3, group }; continue;
    }
    if (group && level === 4 && /^\d{2}:\d{2}(?:\s|$)/.test(text)) { finish(row.start); current = { row, text, level: 4, group }; continue; }
    const legacyRoot = !group && row.plain && /^[-*+] \[\[[^\]\r\n]+\]\](?:.* — |.*\^rd-)/.test(row.text);
    if (legacyRoot) { finish(row.start); current = { row, text: row.text, level: 0, group: '' }; continue; }
    if (!current && !group && row.plain && row.text.trim() && !/^\[.+\]\(obsidian:\/\/quickadd\?/.test(row.text)) current = { row, text: row.text, level: 0, group: '' };
  }
  finish(range.end);
  }
  cache.set(file, { content: file.content, section, entries });
  return entries;
}

export function appendProgressRecord(raw: string, draft: ProgressDraft, section = 'Research'): { content: string; entry: ProgressEntry } {
  const name = sectionName(section);
  if (!/^[A-Za-z0-9-]{6,80}$/.test(draft.id) || !validDate(draft.date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) throw new Error('记录标识、日期或时间无效。');
  if (!draft.body.trim()) throw new Error('请填写进展正文。');
  const body = nativeBody(draft.body), title = oneLine(draft.title);
  const existing = parseProgressEntries({ path: '', content: raw }, name).find(entry => entry.id === draft.id);
  if (existing) {
    if (existing.body !== body || existing.title !== title || existing.date !== draft.date || existing.time !== draft.time || existing.projectPath !== draft.project?.path || existing.problemPath !== draft.problem?.path) throw new Error('这条记录已保存，内容已变化；请打开原文修改。');
    return { content: raw, entry: existing };
  }
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let rows = lines(raw), range = sectionRange(rows, raw.length, name);
  const insert = (source: string, offset: number, addition: string) => {
    const before = source.slice(0, offset), after = source.slice(offset);
    const separator = before.endsWith(eol + eol) ? '' : before.endsWith(eol) ? eol : eol + eol;
    return before + separator + addition.replace(/\r?\n/g, eol) + eol + eol + after;
  };
  if (!range) {
    const boundary = rows.findIndex(row => { const match = heading(row); return row.plain && (/^> ?\[![\w-]+\][+-]? Investment/.test(row.text) || !!match && ((match[1].length === 3 && headingText(match) === 'Reference') || (match[1].length === 2 && headingText(match) === 'Blockers'))); });
    let offset = boundary < 0 ? raw.length : rows[boundary].start;
    const previous = boundary < 0 ? undefined : rows.slice(0, boundary).filter(row => row.text.trim()).at(-1);
    if (previous?.plain && previous.text.trim() === '---') offset = previous.start;
    if (rows.filter(row => row.end <= offset).at(-1)?.openAfter) throw new Error('日记代码块或注释未闭合，未追加记录。');
    raw = insert(raw, offset, '## ' + name); rows = lines(raw); range = sectionRange(rows, raw.length, name)!;
  }
  const groupReference = draft.problem ?? draft.project;
  const groupName = groupReference ? wiki(groupReference) : 'Research notes';
  const groups = rows.filter(row => row.start >= range!.start && row.start < range!.end && heading(row)?.[1].length === 3);
  const target = groups.find(row => groupReference ? normalizeLink(headingText(heading(row)!)) === groupReference.path.replace(/\.md$/, '') : headingText(heading(row)!) === groupName);
  const offset = target ? groups.find(row => row.start > target.start)?.start ?? range.end : range.end;
  if (rows.filter(row => row.end <= offset).at(-1)?.openAfter) throw new Error('日记代码块或注释未闭合，未追加记录。');
  const base = draft.time + (title ? ' · ' + title : '');
  const headings = new Set(rows.flatMap(row => { const match = heading(row); return match ? [headingText(match)] : []; }));
  let entryHeading = base, suffix = 1; while (headings.has(entryHeading)) entryHeading = base + ' (' + (++suffix) + ')';
  const meta = JSON.stringify({ id: draft.id, date: draft.date, time: draft.time, title, project: draft.project?.path ?? '', problem: draft.problem?.path ?? '' }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const entry = ['#### ' + entryHeading, '', '<!-- workbench-progress ' + meta + ' -->', ...(draft.project ? ['项目：' + wiki(draft.project), ''] : []), body, '', '^wb-progress-' + draft.id].join('\n');
  const content = insert(raw, offset, (target ? '' : '### ' + groupName + '\n\n') + entry);
  const parsed = parseProgressEntries({ path: '', content }, name).find(entry => entry.id === draft.id);
  if (!parsed) throw new Error('无法定位新记录，未保存。');
  return { content, entry: parsed };
}

export function insertOptionalProgressSection(body: string, label: 'Questions' | 'Next Steps'): { body: string; cursor: number } {
  const existing = lines(body).find(row => { const match = heading(row); return match?.[1].length === 4 && headingText(match) === label; });
  if (existing) return { body, cursor: existing.end };
  const prefix = body.trim() ? body + (body.endsWith('\n\n') ? '' : body.endsWith('\n') ? '\n' : '\n\n') : '';
  const result = prefix + '#### ' + label + '\n\n'; return { body: result, cursor: result.length };
}
export function cleanOptionalProgressSections(body: string): string {
  const rows = lines(body);
  return clean(rows.filter((row, index) => {
    const match = heading(row);
    if (!match || match[1].length !== 4 || !['Questions', 'Next Steps'].includes(headingText(match))) return true;
    for (const next of rows.slice(index + 1)) { const boundary = heading(next); if (boundary && boundary[1].length <= 4) break; if (next.text.trim()) return true; }
    return false;
  }).map(row => row.raw).join(''));
}
