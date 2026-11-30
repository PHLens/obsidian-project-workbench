import { describe, expect, it } from 'vitest';
import { appendProgressRecord, parseProgressEntries, insertOptionalProgressSection, cleanOptionalProgressSections, type ProgressDraft } from '../../src/model/progress-markdown';

const draft: ProgressDraft = { id: 'entry-one', date: '2026-11-30', time: '14:30', title: 'Baseline result', body: 'Measured the baseline.\n\n- Compare two layouts', project: { path: 'Projects/P.md', title: 'Project P' }, problem: { path: 'Problems/Q.md', title: 'Question Q' } };
const file = (content: string, path = 'Journal/2026-11-30.md') => ({ path, content });
const original = '# Today\n\n## Memos\n\nKeep me.\n\n## Research\n\n[＋ Record Research](obsidian://quickadd?choice=Record%20Research)\n\n> [!note]- Investment\n> Keep investment.\n\n---\n### Reference\n\nKeep references.\n';

describe('portable research progress Markdown', () => {
  it('inserts optional sections once while retaining fenced examples and removing only empty optional headings', () => {
    const body = 'An observation.\n\n```md\n#### Questions\n```';
    const inserted = insertOptionalProgressSection(body, 'Questions');
    expect(insertOptionalProgressSection(inserted.body, 'Questions').body).toBe(inserted.body);
    expect(cleanOptionalProgressSections(inserted.body)).toBe(body);
    expect(cleanOptionalProgressSections(inserted.body + 'What should be measured?')).toContain('What should be measured?');
  });
  it('groups same-problem records and gives same-minute entries distinct source headings', () => {
    const first = appendProgressRecord(original, draft, 'Research');
    const second = appendProgressRecord(first.content, { ...draft, id: 'entry-two', body: 'Second observation.' }, 'Research');
    expect(second.content.split('### [[Problems/Q|Question Q]]')).toHaveLength(2);
    const entries = parseProgressEntries(file(second.content), 'Research');
    expect(entries).toHaveLength(2);
    expect(entries.map(entry => entry.id)).toEqual(['entry-one', 'entry-two']);
    expect(entries[0]).toMatchObject({ date: '2026-11-30', time: '14:30', title: 'Baseline result', body: draft.body, problemPath: 'Problems/Q.md', projectPath: 'Projects/P.md' });
    expect(entries[0].heading).not.toBe(entries[1].heading);
    expect(second.content).toContain('^wb-progress-entry-one'); expect(second.content).toContain('^wb-progress-entry-two');
    expect(second.content.slice(second.content.indexOf('> [!note]- Investment'))).toBe(original.slice(original.indexOf('> [!note]- Investment')));
    expect(second.content.startsWith('# Today\n\n## Memos\n\nKeep me.')).toBe(true);
  });
  it('keeps a shared problem group while retaining the project of each entry', () => {
    const first = appendProgressRecord(original, draft, 'Research');
    const second = appendProgressRecord(first.content, { ...draft, id: 'entry-two', project: { path: 'Projects/R.md', title: 'R' } }, 'Research');
    expect(parseProgressEntries(file(second.content)).map(entry => entry.projectPath)).toEqual(['Projects/P.md', 'Projects/R.md']);
    expect(second.content.split('### [[Problems/Q|Question Q]]')).toHaveLength(2);
  });
  it('is idempotent for an unchanged retry and rejects an edited retry without changing saved text', () => {
    const first = appendProgressRecord(original, draft, 'Research');
    expect(appendProgressRecord(first.content, draft, 'Research').content).toBe(first.content);
    expect(() => appendProgressRecord(first.content, { ...draft, body: 'Edited draft' }, 'Research')).toThrow('已保存');
  });
  it('creates a missing research section before the reference boundary without treating fenced headings as sections', () => {
    const raw = '# Day\n\n```md\n## Research\n### Fake\n```\n\n---\n### Reference\nKeep me.\n';
    const result = appendProgressRecord(raw, draft, 'Research');
    expect(result.content).toContain('```md\n## Research\n### Fake\n```');
    expect(parseProgressEntries(file(result.content))).toHaveLength(1);
    expect(result.content.indexOf('^wb-progress-entry-one')).toBeLessThan(result.content.indexOf('---\n### Reference'));
  });
  it('preserves CRLF and nests pasted headings without changing fenced code', () => {
    const result = appendProgressRecord(original.replace(/\n/g, '\r\n'), { ...draft, body: '# Findings\n\n```md\n## Literal code\n```' }, 'Research');
    expect(result.content).not.toMatch(/(?<!\r)\n/);
    expect(result.content).toContain('##### Findings\r\n\r\n```md\r\n## Literal code\r\n```');
  });
  it('preserves literal metadata and block-ID examples inside fenced content across retries', () => {
    const body = '```md\n^wb-progress-example\n<!-- workbench-progress {"id":"example","date":"2026-11-30"} -->\n```';
    const result = appendProgressRecord(original, { ...draft, body });
    expect(parseProgressEntries(file(result.content))[0].body).toBe(body);
    expect(appendProgressRecord(result.content, { ...draft, body }).content).toBe(result.content);
  });
  it('treats a pasted horizontal-rule fragment as body Markdown rather than file frontmatter', () => {
    const result = appendProgressRecord(original, { ...draft, body: '---\n# Pasted findings\n---\n\nA complete observation.' });
    const entry = parseProgressEntries(file(result.content))[0];
    expect(entry.body).toContain('##### Pasted findings'); expect(entry.body).toContain('A complete observation.');
  });
  it('reads flat timestamp entries and legacy linked bullets without counting reference or investment text', () => {
    const raw = '## Research\n\n### 09:20 · Prior record\n\nOld body [[Problems/Q]].\n\n- [[Problems/R]] — Discovery\n  - **认识变化**：New model.\n\n> [!note]- Investment\n> ### Not research\n\n### Reference\n[[Problems/Q]]\n';
    const entries = parseProgressEntries(file(raw));
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ title: 'Prior record', time: '09:20', date: '2026-11-30' });
    expect(entries[0].links).toContain('Problems/Q'); expect(entries[1].links).toContain('Problems/R');
  });
  it('keeps legacy timestamp headings with problem links separate from the new problem group', () => {
    const raw = '## Research\n\n### 09:20 · [[Problems/Q]]\n\nOlder observation.\n';
    const result = appendProgressRecord(raw, draft);
    const entries = parseProgressEntries(file(result.content));
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ heading: '09:20 · [[Problems/Q]]', time: '09:20', body: 'Older observation.' });
    expect(entries[1]).toMatchObject({ id: 'entry-one', time: '14:30', body: draft.body });
    expect(appendProgressRecord(result.content, draft).content).toBe(result.content);
  });
  it('reuses an unambiguous existing short-link group using scoped reference paths', () => {
    const raw = '## Research\n\n### [[Q]]\n\n#### 09:20\n\nOlder observation.\n';
    const result = appendProgressRecord(raw, draft, 'Research', [{ path: 'Problems/Q.md' }, { path: 'Problems/R.md' }]);
    expect(result.content).not.toContain('### [[Problems/Q|Question Q]]');
    expect(parseProgressEntries(file(result.content))).toHaveLength(2);
    expect(appendProgressRecord(result.content, draft, 'Research', [{ path: 'Problems/Q.md' }]).content).toBe(result.content);
  });
  it('keeps source dates for custom daily filenames and honors a configured section heading', () => {
    const result = appendProgressRecord('# Day\n\n## Lab Notes\n', draft, 'Lab Notes');
    const entry = parseProgressEntries(file(result.content, 'Journal/30 Nov.md'), 'Lab Notes')[0];
    expect(entry.date).toBe('2026-11-30'); expect(entry.line).toBeGreaterThan(2);
  });
  it('reads compatible old sections and appends to the explicitly configured section when both exist', () => {
    const raw = '## Research\n\n### 10:00 · Older\n\n[[Problems/Q]] Old result.\n\n## Lab Notes\n\n### 11:00 · Existing\n\n[[Problems/Q]] Another result.\n';
    const result = appendProgressRecord(raw, draft, 'Lab Notes');
    expect(result.content.indexOf('^wb-progress-entry-one')).toBeGreaterThan(result.content.indexOf('## Lab Notes'));
    expect(parseProgressEntries(file(result.content), 'Lab Notes')).toHaveLength(3);
  });
  it('supports project-only and unassociated research without inventing problem links', () => {
    const first = appendProgressRecord(original, { ...draft, problem: undefined }, 'Research');
    const second = appendProgressRecord(first.content, { ...draft, id: 'entry-two', project: undefined, problem: undefined }, 'Research');
    const entries = parseProgressEntries(file(second.content));
    expect(entries[0].projectPath).toBe('Projects/P.md'); expect(entries[0].problemPath).toBeUndefined();
    expect(entries[1].projectPath).toBeUndefined(); expect(entries[1].problemPath).toBeUndefined();
  });
  it('rejects open code fences and invalid identity/date input before appending', () => {
    expect(() => appendProgressRecord(original, { ...draft, body: '```js\nunfinished' }, 'Research')).toThrow();
    expect(() => appendProgressRecord(original, { ...draft, id: 'bad\n## heading' }, 'Research')).toThrow();
    expect(() => appendProgressRecord(original, { ...draft, date: '2026-02-30' }, 'Research')).toThrow();
  });
});
