import { afterEach, describe, expect, it, vi } from 'vitest';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { progressVault } from '../helpers/progress-vault';
import { ProgressController } from '../../src/ui/progress-controller';
import { parseProgressEntries } from '../../src/model/progress-markdown';
import type { ResearchWorkbenchSettings } from '../../src/ui/settings-model';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';

const now = new Date(2026, 10, 30, 14, 30);
const project = '---\ntype: project\ntitle: P\nproblems: ["[[Problems/Q.md]]"]\n---\n# P';
const question = '---\ntype: problem\nproject: "[[Projects/P.md]]"\n---\n# Q';
const field = <T extends HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(name: string) => document.querySelector<T>(`.modal-content [name="${name}"]`)!;
const save = () => document.querySelector<HTMLButtonElement>('.modal-content [data-action=save]')!.click();
const cancel = () => document.querySelector<HTMLButtonElement>('.modal-content [data-action=cancel]')!.click();
const controllers: ProgressController[] = [];
afterEach(() => { controllers.splice(0).forEach(controller => controller.dispose()); vi.unstubAllGlobals(); });
function start(initial: Record<string, string> = {}) {
  setupDom(); const test = progressVault({ 'Projects/P.md': project, 'Problems/Q.md': question, ...initial });
  const settings = { ...DEFAULT_SETTINGS, projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'], progressHeading: 'Research' } as ResearchWorkbenchSettings;
  const afterSave = vi.fn(async () => {});
  const controller = new ProgressController(test.app, () => settings, afterSave, () => new Date(now)); controllers.push(controller);
  return { ...test, settings, afterSave, controller };
}

describe('shared native progress capture', () => {
  it('saves a preselected problem/project through the native workflow without QuickAdd', async () => {
    const test = start(); const pending = test.controller.recordResearch({ problemPath: 'Problems/Q.md', projectPath: 'Projects/P.md' }); await flushUi();
    expect(field<HTMLSelectElement>('problem').value).toBe('Problems/Q.md'); expect(field<HTMLSelectElement>('project').value).toBe('Projects/P.md');
    field<HTMLTextAreaElement>('body').value = 'Measured the baseline.'; save(); const result = await pending;
    expect(result?.path).toBe('Journal/2026-11-30.md');
    expect(parseProgressEntries({ path: result!.path, content: test.contents.get(result!.path)! })[0]).toMatchObject({ problemPath: 'Problems/Q.md', projectPath: 'Projects/P.md', body: 'Measured the baseline.' });
    expect(test.openFile).not.toHaveBeenCalled(); expect(document.querySelector('.modal-content')).toBeNull(); expect(test.afterSave).toHaveBeenCalledTimes(1);
  });
  it('infers one material problem association and retains selected text and the source link', async () => {
    const test = start({ 'Library/Paper.md': '---\ntype: inbox\nproblems: ["[[Problems/Q.md]]"]\n---\n# Paper' });
    Object.assign(test.app.workspace, { getActiveFile: () => test.files.get('Library/Paper.md'), activeEditor: { editor: { getSelection: () => 'Selected observation.' } } });
    const pending = test.controller.recordResearch(); await flushUi();
    expect(field<HTMLSelectElement>('problem').value).toBe('Problems/Q.md'); expect(field<HTMLTextAreaElement>('body').value).toContain('Selected observation.');
    expect(field<HTMLTextAreaElement>('body').value).toContain('[[Library/Paper|Paper]]');
    save(); const result = await pending; expect(test.contents.get(result!.path)).toContain('Selected observation.');
  });
  it('reuses an open dialog and prevents duplicate submissions', async () => {
    const test = start(); const first = test.controller.recordResearch({ initialBody: 'Keep this draft' }); const second = test.controller.recordResearch({ initialBody: 'Other draft' });
    await flushUi(); expect(document.querySelectorAll('.rw-progress-modal')).toHaveLength(1); expect(field<HTMLTextAreaElement>('body').value).toContain('Keep this draft');
    save(); save(); const results = await Promise.all([first, second]);
    expect(results[0]?.entry.id).toBe(results[1]?.entry.id); expect(parseProgressEntries({ path: results[0]!.path, content: test.contents.get(results[0]!.path)! })).toHaveLength(1);
  });
  it('retains every draft field after a template error and allows cancellation', async () => {
    const test = start({ 'Templates/broken.md': '---\ntags: [broken\n---\n' }); test.config.set('.obsidian-desktop/daily-notes.json', JSON.stringify({ folder: 'Journal', template: 'Templates/broken.md' }));
    const pending = test.controller.recordResearch({ problemPath: 'Problems/Q.md' }); await flushUi();
    field<HTMLInputElement>('title').value = 'Keep title'; field<HTMLTextAreaElement>('body').value = 'Keep body'; save(); await flushUi();
    expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('YAML');
    expect(field<HTMLInputElement>('title').value).toBe('Keep title'); expect(field<HTMLTextAreaElement>('body').value).toBe('Keep body'); expect(field<HTMLSelectElement>('problem').value).toBe('Problems/Q.md');
    cancel(); expect(await pending).toBeNull();
  });
  it('requires confirming a changed destination before writing and preserves the draft', async () => {
    const test = start(); const pending = test.controller.recordResearch({ initialBody: 'Keep details' }); await flushUi();
    test.config.set('.obsidian-desktop/daily-notes.json', JSON.stringify({ folder: 'Journal/Archive' })); save(); await flushUi();
    expect(test.create).not.toHaveBeenCalled(); expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('变更'); expect(field<HTMLTextAreaElement>('body').value).toContain('Keep details');
    expect(document.querySelector('.rw-progress-destination')?.textContent).toContain('Journal/Archive/2026-11-30.md');
    save(); expect((await pending)?.path).toBe('Journal/Archive/2026-11-30.md');
  });
  it('keeps deliberately cleared associations cleared after a rejected save', async () => {
    const test = start({ 'Templates/broken.md': '---\ntags: [broken\n---\n' }); test.config.set('.obsidian-desktop/daily-notes.json', JSON.stringify({ folder: 'Journal', template: 'Templates/broken.md' }));
    const pending = test.controller.recordResearch({ projectPath: 'Projects/P.md', problemPath: 'Problems/Q.md', initialBody: 'Keep body' }); await flushUi();
    field<HTMLSelectElement>('project').value = ''; field<HTMLSelectElement>('problem').value = ''; save(); await flushUi();
    expect(field<HTMLSelectElement>('project').value).toBe(''); expect(field<HTMLSelectElement>('problem').value).toBe('');
    cancel(); await pending;
  });
  it('treats an affected-view refresh failure as a display error after the record is committed', async () => {
    const test = start(); test.afterSave.mockRejectedValueOnce(new Error('Display refresh failed'));
    const pending = test.controller.recordResearch({ initialBody: 'Committed once' }); await flushUi(); save(); const result = await pending; await flushUi();
    expect(document.querySelector('.modal-content')).toBeNull(); expect(parseProgressEntries({ path: result!.path, content: test.contents.get(result!.path)! })).toHaveLength(1);
  });
  it('does not save an empty optional section as a progress entry', async () => {
    const test = start(); const pending = test.controller.recordResearch(); await flushUi();
    Array.from(document.querySelectorAll<HTMLButtonElement>('.rw-progress-modal button')).find(button => button.textContent === '+ Questions')!.click();
    save(); await flushUi();
    expect(test.create).not.toHaveBeenCalled(); expect(document.querySelector('.rw-progress-modal [role=alert]')?.textContent).toContain('正文');
    cancel(); await pending;
  });
});

it('snapshots the currently selected problem plan at save and preserves explicit overrides', async () => {
  const { writeValidationPlan } = await import('../../src/model/validation-plan');
  const test = start({ 'Problems/Q.md': writeValidationPlan(question, { claim: 'Plan Q', method: 'Method Q' }), 'Problems/R.md': writeValidationPlan(question, { claim: 'Plan R', method: 'Method R' }) });
  const pending = test.controller.recordResearch({ projectPath: 'Projects/P.md', problemPath: 'Problems/Q.md', initialBody: 'Observed' }); await flushUi();
  field<HTMLSelectElement>('problem').value = 'Problems/R.md'; field<HTMLSelectElement>('problem').dispatchEvent(new window.Event('change'));
  field<HTMLTextAreaElement>('why').value = 'Explicit reason';
  await test.app.vault.modify(test.files.get('Problems/R.md')! as never, writeValidationPlan(question, { claim: 'Current R', method: 'Updated method' }));
  save(); const result = await pending;
  expect(result?.entry.reasoning).toMatchObject({ claim: 'Current R', method: 'Updated method', why: 'Explicit reason' });
  expect(result?.entry.planSource).toBe('Problems/R.md'); expect(result?.entry.reasoningOrigin).toBe('capture');
});
it('keeps parent lookup lazy and continues an explicitly selected record', async () => {
  const { appendProgressRecord } = await import('../../src/model/progress-markdown');
  const original = appendProgressRecord('## Research\n', { id: 'parent-one', title: 'Parent', date: '2026-11-29', time: '10:00', body: 'Result', project: { path: 'Projects/P.md', title: 'P' } }).content;
  const test = start({ 'Journal/2026-11-29.md': original });
  const pending = test.controller.recordResearch({ projectPath: 'Projects/P.md', initialBody: 'Follow up', initialReasoning: { parents: [{ path: 'Journal/2026-11-29.md', entryId: 'parent-one', blockId: 'wb-progress-parent-one', title: 'Parent' }] } }); await flushUi();
  expect(test.read.mock.calls.some(([file]) => file.path === 'Journal/2026-11-29.md')).toBe(false);
  field<HTMLTextAreaElement>('body').value = 'Follow up edited'; expect(test.read.mock.calls.some(([file]) => file.path === 'Journal/2026-11-29.md')).toBe(false);
  save(); const result = await pending; expect(result?.entry.reasoning?.parents?.[0].entryId).toBe('parent-one');
  expect(test.contents.get('Journal/2026-11-29.md')).toBe(original);
});
it('allows disabling plan inheritance without reading the selected problem body', async () => {
  const test = start(); const pending = test.controller.recordResearch({ problemPath: 'Problems/Q.md', initialBody: 'Quick observation' }); await flushUi();
  field<HTMLInputElement>('inheritPlan').checked = false; test.read.mockClear(); save(); const result = await pending;
  expect(result?.entry.reasoning).toBeUndefined(); expect(test.read.mock.calls.some(([file]) => file.path === 'Problems/Q.md')).toBe(false);
});
