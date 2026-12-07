import { normalizeReasoning, hasReasoning, renderReasoning, readReasoning, readReasoningRevisions, type ResearchReasoning, type ReasoningRevision } from './research-reasoning';
import { scanMarkdownLines as lines, markdownHeading as heading, markdownHeadingText as headingText, type MarkdownLine as Line } from './markdown-structure';
import type { VaultFile } from './types';
import { normalizeLink } from './types';
import { resolveAssociationPath } from './inbox';

export interface ProgressReference { path: string; title: string; }
export interface ProgressDraft {
  id: string; date: string; time: string; title: string; body: string;
  project?: ProgressReference; problem?: ProgressReference; reasoning?: ResearchReasoning; reasoningOrigin?: string; planSource?: string;
}
export interface ProgressEntry {
  id?: string; date?: string; time?: string; title: string; body: string; heading: string;
  path: string; line: number; start: number; end: number; links: string[];
  projectPath?: string; problemPath?: string; group?: string; blockId?: string; reasoning?: ResearchReasoning; reasoningIssue?: string; reasoningUpdatedAt?: string; reasoningRevisions?: ReasoningRevision[]; reasoningOrigin?: string; planSource?: string; explicitAssociations: boolean;
}

interface Section { start: number; end: number; name: string; }
const aliases = ['Research', 'TIL', '研究记录', 'Research Delta'];
const oneLine = (value: string) => value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
const clean = (value: string) => value.replace(/\r\n?/g, '\n').replace(/^(?:[ \t]*\n)+/, '').replace(/(?:\n[ \t]*)+$/, '');
const links = (text: string) => [...new Set([...lines(text).filter(row => row.plain).map(row => row.text.replace(/(`+)[\s\S]*?\1/g, '')).join('\n').matchAll(/!?\[\[([^\]\r\n]+)\]\]/g)].map(match => normalizeLink(match[0])).filter((value): value is string => !!value))];
const cache = new WeakMap<VaultFile, { content: string; section: string; entries: ProgressEntry[] }>();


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
  const rows = lines(clean(body), false);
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
function metadata(rows: Line[], hasHeader: boolean): { value: Record<string, unknown>; index: number } | undefined {
  const index = rows.findIndex((row, index) => index >= (hasHeader ? 1 : 0) && !!row.text.trim());
  const row = rows[index];
  if (!row?.outside) return undefined;
  const value = /^ {0,3}<!-- workbench-progress (\{.*\}) -->[ \t]*$/.exec(row.text)?.[1];
  try {
    const parsed = value ? JSON.parse(value) : undefined;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) && typeof parsed.id === 'string' ? { value: parsed, index } : undefined;
  } catch { return undefined; }
}
function structuredAssociation(stored: unknown, visible?: string): string | undefined {
  if (typeof stored !== 'string' || !stored) return undefined;
  const target = visible ? normalizeLink(visible) : undefined, original = normalizeLink(stored);
  if (!target || target === original || !target.includes('/') && target === original?.split('/').at(-1)) return stored;
  return target + '.md';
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
    const raw = file.content.slice(current.row.start, end), rawRows = lines(raw, false);
    const marker = metadata(rawRows, true), meta = marker?.value;
    let last = rawRows.length - 1; while (last >= 0 && !rawRows[last].text.trim()) last--;
    const terminal = last >= 0 && rawRows[last].plain ? /^\^(wb-progress-([A-Za-z0-9-]+)|rd-[A-Za-z0-9-]+)[ \t]*$/.exec(rawRows[last].text) : null;
    const bodyRows = rawRows.filter((_row, index) => !(current!.level && index === 0) && index !== marker?.index && !(terminal && index === last));
    let body = clean(bodyRows.map(row => row.raw).join(''));
    let projectLink: string | undefined;
    if (meta && typeof meta.project === 'string' && meta.project) {
      const first = body.split('\n')[0];
      projectLink = /^项目：[ \t]*(\[\[[^\]\r\n]+\]\])[ \t]*$/.exec(first)?.[1];
      if (projectLink) body = clean(body.slice(first.length));
    }
    const groupLink = /^\[\[[^\]\r\n]+\]\]$/.test(current.group) ? current.group : undefined;
    const id = meta && typeof meta.id === 'string' ? meta.id : terminal ? terminal[2] ?? terminal[1] : !current.level ? /\^(rd-[A-Za-z0-9-]+)[ \t]*$/.exec(current.row.text)?.[1] : undefined;
    let reasoning: ResearchReasoning | undefined, reasoningIssue: string | undefined;
    if (id) { try { const block = readReasoning(body, id); if (block) { reasoning = block.reasoning; body = clean(body.slice(0, block.start) + body.slice(block.end)); } } catch { reasoningIssue = '推理区块需检查'; } }
    const time = /^(\d{2}:\d{2})/.exec(current.text)?.[1];
    const title = meta && meta.associationMode !== 'legacy' && typeof meta.title === 'string' ? meta.title : current.text.replace(/^\d{2}:\d{2}(?: \(\d+\))?(?: · )?/, '').replace(/^[-*+]\s+/, '').trim();
    const date = meta && typeof meta.date === 'string' && validDate(meta.date) ? meta.date : file.path.match(/(?:^|\/)(\d{4}-\d{2}-\d{2})\.md$/)?.[1];
    const inlineId = !current.level ? /\^(rd-[A-Za-z0-9-]+)[ \t]*$/.exec(current.row.text)?.[1] : undefined;
    entries.push({ path: file.path, id: id ?? inlineId, blockId: terminal?.[1] ?? inlineId, reasoning, reasoningIssue, reasoningUpdatedAt: typeof meta?.reasoningUpdatedAt === 'string' ? meta.reasoningUpdatedAt : undefined, reasoningRevisions: readReasoningRevisions(meta?.reasoningRevisions), reasoningOrigin: typeof meta?.reasoningOrigin === 'string' ? meta.reasoningOrigin : undefined, planSource: typeof meta?.planSource === 'string' ? meta.planSource : undefined, date, time, title, body, heading: current.level ? current.text : '', line: current.row.line, start: current.row.start, end, group: current.group || undefined,
      links: links(current.group + '\n' + raw), explicitAssociations: !!meta && meta.associationMode !== 'legacy',
      projectPath: structuredAssociation(meta?.project, projectLink ?? (!meta?.problem ? groupLink : undefined)),
      problemPath: structuredAssociation(meta?.problem, groupLink) });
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

export function appendProgressRecord(raw: string, draft: ProgressDraft, section = 'Research', references: Array<{ path: string }> = []): { content: string; entry: ProgressEntry } {
  const name = sectionName(section);
  if (!/^[A-Za-z0-9-]{6,80}$/.test(draft.id) || !validDate(draft.date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.time)) throw new Error('记录标识、日期或时间无效。');
  if (!draft.body.trim()) throw new Error('请填写进展正文。');
  const body = nativeBody(draft.body), title = oneLine(draft.title);
  const context = [...new Map([...references, ...[draft.project, draft.problem].filter((value): value is ProgressReference => !!value)].map(value => [value.path, value])).values()];
  const samePath = (left?: string, right?: string) => left === right || !!left && !!right && resolveAssociationPath(left, context) === right;
  const existing = parseProgressEntries({ path: '', content: raw }, name).find(entry => entry.id === draft.id);
  if (existing) {
    if (existing.body !== body || existing.title !== title || existing.date !== draft.date || existing.time !== draft.time || !samePath(existing.projectPath, draft.project?.path) || !samePath(existing.problemPath, draft.problem?.path) || JSON.stringify(normalizeReasoning(existing.reasoning)) !== JSON.stringify(normalizeReasoning(draft.reasoning))) throw new Error('这条记录已保存，内容已变化；请打开原文修改。');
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
  const target = groups.find(row => { const text = headingText(heading(row)!); return groupReference ? /^\[\[[^\]\r\n]+\]\]$/.test(text) && resolveAssociationPath(text, context) === groupReference.path : text === groupName; });
  const offset = target ? groups.find(row => row.start > target.start)?.start ?? range.end : range.end;
  if (rows.filter(row => row.end <= offset).at(-1)?.openAfter) throw new Error('日记代码块或注释未闭合，未追加记录。');
  const base = draft.time + (title ? ' · ' + title : '');
  const headings = new Set(rows.flatMap(row => { const match = heading(row); return match ? [headingText(match)] : []; }));
  let entryHeading = base, suffix = 1; while (headings.has(entryHeading)) entryHeading = base + ' (' + (++suffix) + ')';
  const meta = JSON.stringify({ id: draft.id, date: draft.date, time: draft.time, title, project: draft.project?.path ?? '', problem: draft.problem?.path ?? '', ...(hasReasoning(draft.reasoning) ? { reasoningOrigin: draft.reasoningOrigin ?? 'capture', ...(draft.planSource ? { planSource: draft.planSource } : {}) } : {}) }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const entry = ['#### ' + entryHeading, '', '<!-- workbench-progress ' + meta + ' -->', ...(draft.project ? ['项目：' + wiki(draft.project), ''] : []), body, ...(hasReasoning(draft.reasoning) ? ['', renderReasoning(draft.reasoning!, draft.id)] : []), '', '^wb-progress-' + draft.id].join('\n');
  const content = insert(raw, offset, (target ? '' : '### ' + groupName + '\n\n') + entry);
  const parsed = parseProgressEntries({ path: '', content }, name).find(entry => entry.id === draft.id);
  if (!parsed) throw new Error('无法定位新记录，未保存。');
  return { content, entry: parsed };
}

export function insertOptionalProgressSection(body: string, label: 'Questions' | 'Next Steps'): { body: string; cursor: number } {
  const existing = lines(body, false).find(row => { const match = heading(row); return match?.[1].length === 4 && headingText(match) === label; });
  if (existing) return { body, cursor: existing.end };
  const prefix = body.trim() ? body + (body.endsWith('\n\n') ? '' : body.endsWith('\n') ? '\n' : '\n\n') : '';
  const result = prefix + '#### ' + label + '\n\n'; return { body: result, cursor: result.length };
}
export function cleanOptionalProgressSections(body: string): string {
  const rows = lines(body, false);
  return clean(rows.filter((row, index) => {
    const match = heading(row);
    if (!match || match[1].length !== 4 || !['Questions', 'Next Steps'].includes(headingText(match))) return true;
    for (const next of rows.slice(index + 1)) { const boundary = heading(next); if (boundary && boundary[1].length <= 4) break; if (next.text.trim()) return true; }
    return false;
  }).map(row => row.raw).join(''));
}

export interface ProgressIdentity { id?: string; heading?: string; group?: string; body?: string; line?: number; }
export function findProgressEntry(entries: ProgressEntry[], source: ProgressIdentity, strict = false): ProgressEntry | undefined {
  let matches = source.id ? entries.filter(entry => entry.id === source.id) : entries.filter(entry => entry.heading === (source.heading ?? ''));
  if (!source.id) {
    const group = matches.filter(entry => (entry.group ?? '') === (source.group ?? '')); if (group.length) matches = group;
    const unchanged = typeof source.body === 'string' ? matches.filter(entry => entry.body === source.body) : [];
    if (unchanged.length) matches = unchanged;
    else if (strict) return undefined;
  }
  if (matches.length > 1) throw new Error('存在重名记录，无法确定原文位置；请先在原文区分。');
  return matches[0];
}
export function annotateProgressEntry(file: VaultFile, expected: ProgressEntry, value: ResearchReasoning, options: { id?: string; at: string }, section = 'Research'): { content: string; entry: ProgressEntry } {
  const entry = findProgressEntry(parseProgressEntries(file, section), expected, true);
  if (!entry) throw new Error('记录已变化或删除，请重新打开后重试。');
  const state = (entry: ProgressEntry) => JSON.stringify([entry.body, entry.heading, entry.group, entry.date, entry.time, entry.title, entry.projectPath, entry.problemPath, normalizeReasoning(entry.reasoning)]);
  if (state(entry) !== state(expected)) throw new Error('记录已变化，请重新打开后重试；输入已保留。');
  if (entry.reasoningIssue) throw new Error(entry.reasoningIssue + '，请先检查原文。');
  const reasoning = normalizeReasoning(value), oldReasoning = normalizeReasoning(entry.reasoning);
  if (entry.id && entry.blockId && JSON.stringify(reasoning) === JSON.stringify(oldReasoning)) return { content: file.content, entry };
  const id = entry.id ?? options.id;
  if (!id || !/^[A-Za-z0-9-]{6,80}$/.test(id)) throw new Error('记录标识无效。');
  const eol = file.content.includes('\r\n') ? '\r\n' : '\n';
  let chunk = file.content.slice(entry.start, entry.end);
  const owned = readReasoning(chunk, id);
  if (owned) chunk = chunk.slice(0, owned.start) + chunk.slice(owned.end);
  let rows = lines(chunk, false); const marker = metadata(rows, true);
  const revisions = readReasoningRevisions(marker?.value.reasoningRevisions);
  if (hasReasoning(oldReasoning) && JSON.stringify(oldReasoning) !== JSON.stringify(reasoning)) revisions.push({ at: options.at, reasoning: oldReasoning });
  const meta: Record<string, unknown> = { ...(marker?.value ?? {}), id, date: entry.date, reasoningUpdatedAt: options.at, reasoningOrigin: 'supplement', ...(revisions.length ? { reasoningRevisions: revisions } : {}) };
  if (!entry.explicitAssociations) meta.associationMode = 'legacy';
  const serialized = '<!-- workbench-progress ' + JSON.stringify(meta).replace(/</g, '\\u003c').replace(/>/g, '\\u003e') + ' -->';
  if (marker) {
    const row = rows[marker.index], indent = /^ */.exec(row.text)![0]; chunk = chunk.slice(0, row.start) + indent + serialized + row.raw.slice(row.text.length) + chunk.slice(row.end);
  } else {
    const first = rows[0], prefix = chunk.slice(0, first.end);
    chunk = prefix + (prefix.endsWith('\n') ? '' : eol) + (entry.heading ? '' : '  ') + serialized + eol + chunk.slice(first.end);
  }
  const data = renderReasoning(reasoning, id).replace(/\r?\n/g, eol);
  rows = lines(chunk, false);
  const terminal = entry.blockId ? rows.find(row => row.plain && row.text.trim() === '^' + entry.blockId) : undefined;
  const offset = terminal?.start ?? chunk.length;
  if (data) {
    const before = chunk.slice(0, offset); chunk = before + (before.endsWith(eol + eol) ? '' : eol + eol) + data + eol + eol + chunk.slice(offset);
  }
  if (!entry.blockId) chunk += (chunk.endsWith(eol + eol) ? '' : eol + eol) + '^wb-progress-' + id + eol + eol;
  const content = file.content.slice(0, entry.start) + chunk + file.content.slice(entry.end);
  const updated = findProgressEntry(parseProgressEntries({ path: file.path, content }, section), { id });
  if (!updated || updated.body !== expected.body) throw new Error('无法安全保留原记录正文，未保存。');
  return { content, entry: updated };
}
