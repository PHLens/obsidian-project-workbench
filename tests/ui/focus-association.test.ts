import { afterEach, expect, it, vi } from 'vitest';
import type { App } from 'obsidian';
import { setupDom } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { AssociateProblemModal } from '../../src/ui/modals/associate-problem-modal';

afterEach(() => vi.unstubAllGlobals());
it('retains the association form after reaching the focus limit so focus can be unchecked', async () => {
  const { browser } = setupDom();
  const submit = vi.fn(async (_path: string, focused?: boolean) => { if (focused) throw new Error('每个项目最多设置 3 个焦点问题'); });
  new AssociateProblemModal({} as App, [{ path: 'Problems/Q.md', title: 'Q' }], submit).open();
  const focus = document.querySelector<HTMLInputElement>('.modal-content input[type=checkbox]')!; focus.checked = true;
  const button = document.querySelector<HTMLButtonElement>('.modal-content button')!;
  await Promise.resolve(button.onclick!(new browser.PointerEvent('click') as unknown as PointerEvent)).catch(() => {});
  expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('3');
  expect(document.querySelector('.modal-content')).not.toBeNull(); expect(focus.checked).toBe(true);
  focus.checked = false; await Promise.resolve(button.onclick!(new browser.PointerEvent('click') as unknown as PointerEvent));
  expect(document.querySelector('.modal-content')).toBeNull(); expect(submit).toHaveBeenLastCalledWith('Problems/Q.md', false);
});
