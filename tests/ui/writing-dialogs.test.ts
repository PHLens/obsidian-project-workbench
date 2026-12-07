import { afterEach, expect, it, vi } from 'vitest';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian',async()=>import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { WritingMaterialModal } from '../../src/ui/modals/writing-material-modal';
afterEach(()=>vi.unstubAllGlobals());
it('keeps a material draft and shows a save error without altering its source',async()=>{
 setupDom();const t=interactiveVault({'Records/Day.md':'# Day\nObserved. ^r'});const submit=vi.fn(async()=>{throw new Error('Conflict');});
 new WritingMaterialModal(t.app,undefined,submit).open();await flushUi();
 const link=document.querySelector<HTMLInputElement>('[name=source]')!;link.value='[[Records/Day#^r]]';
 const purpose=document.querySelector<HTMLTextAreaElement>('[name=purpose]')!;purpose.value='Support the mechanism';
 (document.querySelector('[data-action=save]') as HTMLElement).click();await flushUi();
 expect(document.querySelector('[role=alert]')?.textContent).toContain('Conflict');expect(purpose.value).toBe('Support the mechanism');expect(t.modify).not.toHaveBeenCalled();
});
