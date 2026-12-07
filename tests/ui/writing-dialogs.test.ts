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
it('loads current material values after a source changes before editing and rejects removed entries',async()=>{
 setupDom();const { planWritingInitialization,writeWritingMaterial }=await import('../../src/model/writing-markdown');const { WritingController }=await import('../../src/ui/writing-controller');
 const item={id:'a',source:'[[Records/Day]]',section:'general' as const,purpose:'Old purpose'};
 const initial=writeWritingMaterial(planWritingInitialization('---\ntype: writing\n---\n# P').content,{action:'upsert',value:item});
 const t=interactiveVault({'Writing/P.md':writeWritingMaterial(initial,{action:'upsert',value:{...item,purpose:'New purpose'}})});
 const controller=new WritingController(t.app,{scope:()=>({writingDirectories:['Writing'],templatePaths:[]}),projectPath:()=>'',files:()=>[],saved:async()=>{}});
 await controller.material('Writing/P.md',item);expect(document.querySelector<HTMLTextAreaElement>('[name=purpose]')?.value).toBe('New purpose');
 document.querySelector<HTMLButtonElement>('.modal-content button')!.click();t.contents.set('Writing/P.md',writeWritingMaterial(initial,{action:'remove',id:'a'}));
 await expect(controller.material('Writing/P.md',item)).rejects.toThrow();controller.dispose();
});
