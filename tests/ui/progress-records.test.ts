import { afterEach, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { appendProgressRecord } from '../../src/model/progress-markdown';
import { ResearchWorkbenchView } from '../../src/ui/workbench-view';

afterEach(() => vi.unstubAllGlobals());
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
