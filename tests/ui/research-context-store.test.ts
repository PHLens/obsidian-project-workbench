import { expect, it } from 'vitest';
import { progressVault } from '../helpers/progress-vault';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';
import { ResearchContextStore } from '../../src/ui/research-context-store';

it('reindexes an experiment on edits without rereading the journal or writing metadata', async () => {
  const trial = 'Lab/Trial.md';
  const test = progressVault({
    'Problems/Q.md': '---\ntype: problem\n---',
    [trial]: '---\ntype: experiment\nproblems: ["[[Q]]"]\n---',
    'Journal/2026-12-01.md': '## Research\n### 10:00 · Observation\nSummary.\n\n[[Trial]]',
  });
  const settings = { ...DEFAULT_SETTINGS, problemDirectories: ['Problems'], experimentDirectories: ['Lab'], recordDirectories: ['Journal'] };
  const store = new ResearchContextStore(test.app, () => settings, () => false);
  expect((await store.load(undefined, 'Problems/Q.md')).records).toHaveLength(1);
  expect(test.modify).not.toHaveBeenCalled();
  test.read.mockClear();
  await test.modify(test.files.get(trial)!, '---\ntype: experiment\nproblems: []\n---');
  expect((await store.load(undefined, 'Problems/Q.md')).records).toHaveLength(0);
  expect(test.read.mock.calls.map(([file]) => file.path)).toEqual([trial]);
  store.dispose();
});

it('lazily loads configured research scopes and rereads only dirty records', async () => {
  const test = progressVault({ 'Projects/P.md': '---\ntype: project\nproblems: ["[[Problems/Q]]"]\n---\n# P', 'Problems/Q.md': '---\ntype: problem\n---\n# Q', 'Journal/2026-11-30.md': '## Research\n\n### 14:30\n[[Problems/Q]] Observed a result.', 'Outside/Other.md': '# Unrelated' });
  const settings = { ...DEFAULT_SETTINGS, projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] };
  const store = new ResearchContextStore(test.app, () => settings, () => false);
  expect(test.read).not.toHaveBeenCalled(); expect((await store.load('Projects/P.md')).records).toHaveLength(1);
  expect(test.read.mock.calls.some(([file]) => file.path === 'Outside/Other.md')).toBe(false); test.read.mockClear();
  await store.load('Projects/P.md'); expect(test.read).not.toHaveBeenCalled();
  await test.app.vault.modify(test.files.get('Journal/2026-11-30.md')! as never, '## Research\n\n### 15:00\n[[Problems/Q]] New result.');
  expect(test.read).not.toHaveBeenCalled(); await store.load('Projects/P.md');
  expect(test.read.mock.calls.map(([file]) => file.path)).toEqual(['Journal/2026-11-30.md']); store.dispose();
});
