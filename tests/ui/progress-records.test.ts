import { afterEach, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { appendProgressRecord } from '../../src/model/progress-markdown';
import { ResearchWorkbenchView } from '../../src/ui/workbench-view';

afterEach(() => vi.unstubAllGlobals());
it('opens the original daily section and avoids ambiguous experiment names without reading unrelated files', async () => {
  setupDom();
  const daily = 'Journal/2026-11-30.md';
  const test = interactiveVault({
    'Projects/P.md': '---\ntype: project\n---',
    'Lab/Trial.md': '---\ntype: experiment\nproject: "[[Projects/P]]"\n---',
    'Lab/Shared.md': '---\ntype: experiment\nproject: "[[Projects/P]]"\n---',
    'Outside/Shared.md': '# Writing draft',
    [daily]: '## Research\n\n### 09:20 · Check\n\nSummary.\n\n[[Trial]]\n\n### 11:00 · Different note\n[[Shared]]',
  });
  const scope = { projectDirectories: ['Projects'], experimentDirectories: ['Lab'], recordDirectories: ['Journal'] };
  const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, scope);
  await view.onOpen();
  expect(view.getResearchRecords('Projects/P.md')?.map(record => record.title)).toEqual(['Check']);
  expect(test.read.mock.calls.map(([file]) => file.path)).not.toContain('Outside/Shared.md');
  document.querySelector<HTMLButtonElement>('.rw-sidebar [aria-label="进展记录"]')!.click();
  document.querySelector<HTMLButtonElement>('.rw-progress-entry [data-action=open-record]')!.click();
  await flushUi();
  expect(test.openFile).toHaveBeenCalledWith(test.files.get(daily), { eState: { line: 2 } });
  view.onunload();
});
it('disambiguates duplicate legacy timestamps by their problem group after earlier text moves', async () => {
  setupDom();
  const daily = '## Research\n\n### [[Problems/Q]]\n\n#### 09:20\n\nFirst observation.\n\n### [[Problems/R]]\n\n#### 09:20\n\nSecond observation.\n';
  const test = interactiveVault({ 'Projects/P.md': '---\ntype: project\nproblems: ["[[Problems/Q]]", "[[Problems/R]]"]\n---\n# P', 'Problems/Q.md': '---\ntype: problem\n---\n# Q', 'Problems/R.md': '---\ntype: problem\n---\n# R', 'Journal/2026-11-30.md': daily });
  const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, { projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] }); await view.onOpen();
  document.querySelector<HTMLButtonElement>('.rw-sidebar [aria-label="进展记录"]')!.click();
  const second = Array.from(document.querySelectorAll<HTMLElement>('.rw-progress-entry')).find(row => row.textContent?.includes('Second observation.'))!;
  test.contents.set('Journal/2026-11-30.md', 'New introduction.\n\n' + daily);
  second.querySelector<HTMLButtonElement>('[data-action=open-record]')!.click(); await flushUi();
  expect(test.openFile).toHaveBeenCalledWith(test.files.get('Journal/2026-11-30.md'), { eState: { line: 12 } }); view.onunload();
});
it('declines ambiguous legacy source records rather than opening the first matching timestamp', async () => {
  setupDom();
  const daily = '## Research\n\n### [[Problems/Q]]\n\n#### 09:20\n\nSame observation.\n\n#### 09:20\n\nSame observation.\n';
  const test = interactiveVault({ 'Projects/P.md': '---\ntype: project\nproblems: ["[[Problems/Q]]"]\n---\n# P', 'Problems/Q.md': '---\ntype: problem\n---\n# Q', 'Journal/2026-11-30.md': daily });
  const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, { projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] }); await view.onOpen();
  document.querySelector<HTMLButtonElement>('.rw-sidebar [aria-label="进展记录"]')!.click();
  document.querySelector<HTMLButtonElement>('.rw-progress-entry [data-action=open-record]')!.click(); await flushUi(); expect(test.openFile).not.toHaveBeenCalled(); view.onunload();
});
it('shows each progress entry and locates its current source by ID after journal edits', async () => {
  setupDom();
  const saved = appendProgressRecord('# Daily\n\n## Research\n', { id: 'source-one', date: '2026-11-30', time: '14:30', title: 'Baseline result', body: 'A useful observation.', problem: { path: 'Problems/Q.md', title: 'Q' } });
  const test = interactiveVault({ 'Projects/P.md': '---\ntype: project\nproblems: ["[[Problems/Q.md]]"]\n---\n# P', 'Problems/Q.md': '---\ntype: problem\n---\n# Q', 'Journal/2026-11-30.md': saved.content });
  const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, { projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] }); await view.onOpen();
  document.querySelector<HTMLButtonElement>('.rw-sidebar [aria-label="进展记录"]')!.click();
  expect(document.querySelector('.rw-records-panel')?.textContent).toContain('Baseline result');
  expect(document.querySelector('.rw-records-panel')?.textContent).toContain('A useful observation.');
  test.contents.set('Journal/2026-11-30.md', 'New introduction.\n\n' + saved.content); test.read.mockClear();
  document.querySelector<HTMLButtonElement>('.rw-records-panel [data-action="open-record"]')!.click(); await flushUi();
  expect(test.read.mock.calls.map(([file]) => file.path)).toEqual(['Journal/2026-11-30.md']);
  expect(test.openFile).toHaveBeenCalledWith(test.files.get('Journal/2026-11-30.md'), { eState: { line: saved.entry.line + 2 } });
  view.onunload();
});
