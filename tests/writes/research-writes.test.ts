import { expect, it, vi } from 'vitest';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { progressVault } from '../helpers/progress-vault';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';
import { sha256 } from '../../src/ui/vault-writes';
import { appendProgressRecord, parseProgressEntries } from '../../src/model/progress-markdown';
import { writeResearchAnchor, writeProblemPlan, writeRecordReasoning } from '../../src/ui/research-writes';
import { readValidationPlan } from '../../src/model/validation-plan';

const settings = { ...DEFAULT_SETTINGS, projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] };
it('saves changed project-anchor fields and protects later edits', async () => {
  const raw = '---\ntype: project\ncustom: kept\n---\n# P'; const test = progressVault({ 'Projects/P.md': raw });
  await writeResearchAnchor(test.app, 'Projects/P.md', sha256(raw), { research_question: 'Which mechanism explains the gain?', paper_claim: 'A provisional contribution.' }, settings);
  expect(test.contents.get('Projects/P.md')).toContain('custom: kept'); expect(test.contents.get('Projects/P.md')).toContain('research_question:');
  await expect(writeResearchAnchor(test.app, 'Projects/P.md', sha256(raw), { paper_claim: 'Overwrite' }, settings)).rejects.toThrow('冲突');
});
it('updates only an owned validation block while retaining unrelated problem text', async () => {
  const raw = '---\ntype: problem\n---\n# Q\n\n## Next Step\n- [ ] Keep action'; const test = progressVault({ 'Problems/Q.md': raw });
  await writeProblemPlan(test.app, 'Problems/Q.md', sha256(raw), { claim: 'A matters.', method: 'Use a control.' }, settings);
  expect(readValidationPlan(test.contents.get('Problems/Q.md')!)).toMatchObject({ claim: 'A matters.', method: 'Use a control.' }); expect(test.contents.get('Problems/Q.md')).toContain('- [ ] Keep action');
});
it('annotates a selected record atomically while retaining unrelated journal edits', async () => {
  const raw = appendProgressRecord('## Research\n', { id: 'round-one', date: '2026-11-30', time: '14:30', title: 'Result', body: 'Observed a result.' }).content;
  const test = progressVault({ 'Journal/2026-11-30.md': raw }); const expected = parseProgressEntries({ path: 'Journal/2026-11-30.md', content: raw })[0];
  test.contents.set(expected.path, 'Unrelated editor text.\n\n' + raw);
  const result = await writeRecordReasoning(test.app, expected, { why: 'Check the mechanism.', interpretation: 'Still uncertain.' }, settings, async () => [], '2026-11-30T16:00:00Z');
  expect(result.entry.body).toBe('Observed a result.'); expect(test.contents.get(expected.path)).toContain('Unrelated editor text.');
});
it('rejects scope changes and stale record observations without touching the source', async () => {
  const raw = appendProgressRecord('## Research\n', { id: 'round-one', title: 'Title', date: '2026-11-30', time: '14:30', body: 'Original' }).content;
  const test = progressVault({ 'Journal/2026-11-30.md': raw }); const expected = parseProgressEntries({ path: 'Journal/2026-11-30.md', content: raw })[0];
  await expect(writeRecordReasoning(test.app, expected, { why: 'Reason' }, { ...settings, recordDirectories: ['Other'] }, async () => [], 'now')).rejects.toThrow('范围');
  test.contents.set(expected.path, raw.replace('Original', 'External edit'));
  await expect(writeRecordReasoning(test.app, expected, { why: 'Reason' }, settings, async () => [], 'now')).rejects.toThrow('变化');
  expect(test.contents.get(expected.path)).toContain('External edit'); expect(test.contents.get(expected.path)).not.toContain('Reason');
});
