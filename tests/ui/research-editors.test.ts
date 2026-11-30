import { expect, it, vi } from 'vitest';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { progressVault } from '../helpers/progress-vault';
import { ResearchAnchorModal } from '../../src/ui/modals/research-anchor-modal';
import { createReasoningFields } from '../../src/ui/components/research-reasoning-fields';

it('retains the anchor draft and editable controls after a conflicting save', async () => {
  setupDom(); const test = progressVault();
  new ResearchAnchorModal(test.app, { research_question: 'Old', paper_claim: 'Keep' }, async () => { throw new Error('文件冲突'); }).open();
  const question = document.querySelector<HTMLTextAreaElement>('[name=research_question]')!; question.value = 'New question';
  document.querySelector<HTMLButtonElement>('[data-action=save]')!.click(); await flushUi();
  expect(question.value).toBe('New question'); expect(question.disabled).toBe(false); expect(document.querySelector('[role=alert]')?.textContent).toContain('冲突');
});
it('loads parent candidates only on disclosure and ignores late results after disposal', async () => {
  setupDom(); let complete!: (value: never[]) => void;
  const load = vi.fn(() => new Promise<never[]>(resolve => { complete = resolve; })); const root = document.body.createDiv();
  const fields = createReasoningFields(root, { loadParents: load, initial: { why: 'Keep draft' } });
  expect(load).not.toHaveBeenCalled();
  const disclosure = root.querySelector<HTMLDetailsElement>('[data-parents]')!; disclosure.open = true; disclosure.dispatchEvent(new window.Event('toggle'));
  await flushUi(); expect(load).toHaveBeenCalledTimes(1); fields.setDisabled(true); fields.dispose(); complete([]); await flushUi();
  expect(root.querySelectorAll('[data-parent-option]')).toHaveLength(0); expect(fields.getValue().why).toBe('Keep draft');
});
it('keeps unavailable selected parents removable and disables asynchronously created controls during save', async () => {
  setupDom(); const root = document.body.createDiv(); const initial = { parents: [{ path: 'Journal/gone.md', entryId: 'gone', blockId: 'wb-progress-gone', title: 'Gone' }] };
  const fields = createReasoningFields(root, { initial, loadParents: async () => [] }); fields.setDisabled(true);
  const disclosure = root.querySelector<HTMLDetailsElement>('[data-parents]')!; disclosure.open = true; disclosure.dispatchEvent(new window.Event('toggle')); await flushUi();
  const parent = root.querySelector<HTMLInputElement>('[data-parent-option]')!; expect(parent.checked).toBe(true); expect(parent.disabled).toBe(true);
  fields.setDisabled(false); parent.checked = false; parent.dispatchEvent(new window.Event('change')); expect(fields.getValue().parents).toBeUndefined(); fields.dispose();
});
