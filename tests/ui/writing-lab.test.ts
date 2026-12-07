import { afterEach, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian',async()=>import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { ResearchWorkbenchView } from '../../src/ui/workbench-view';
const project='---\ntype: project\n---\n# Demo';
const draft='---\ntype: writing\nproject: "[[Projects/P]]"\n---\n# Introduction\nOriginal prose.\n';
const scope={projectDirectories:['Projects'],writingDirectories:['Writing']};
const button=(label:string)=>Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(b=>b.textContent===label)!;
afterEach(()=>vi.unstubAllGlobals());
it('opens a legacy draft without writes and initializes only after its preview is confirmed',async()=>{
 setupDom();const t=interactiveVault({'Projects/P.md':project,'Writing/P.md':draft},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();
 button('写作').click();await flushUi();expect(document.querySelector('.rw-writing-panel')?.textContent).toContain('P');expect(t.modify).not.toHaveBeenCalled();
 button('启用写作练习').click();await flushUi();expect(document.querySelector('.modal-container')?.textContent).toContain('预览');button('取消').click();expect(t.contents.get('Writing/P.md')).toBe(draft);
 button('启用写作练习').click();await flushUi();button('确认启用').click();await flushUi();await flushUi();
 expect(t.contents.get('Writing/P.md')).toContain(draft);expect(document.querySelectorAll('.rw-writing-practice')).toHaveLength(3);
 button('继续练习').click();await flushUi();expect(t.openFile).toHaveBeenCalled();v.onunload();
});
it('keeps different projects writing selections separate and navigation read-only',async()=>{
 setupDom();const t=interactiveVault({'Projects/P.md':project,'Projects/Q.md':project,'Writing/P.md':draft,'Writing/Q.md':draft.replace('[[Projects/P]]','[[Projects/Q]]')},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();await v.setState({projectPath:'Projects/P.md',panel:'writing',writing:{selectedPath:'Writing/P.md'}},{history:false});
 expect(document.querySelector('.rw-writing-panel')?.textContent).toContain('P');
 await v.setState({projectPath:'Projects/Q.md',panel:'writing',writing:{selectedPath:'Writing/P.md'}},{history:false});
 expect(document.querySelector('.rw-writing-panel [data-writing-title]')?.textContent).toBe('Q');expect(t.modify).not.toHaveBeenCalled();v.onunload();
});
it('adds, reassigns and removes one material association while preserving its source',async()=>{
 const {browser}=setupDom();const source='# Day\n## Research\nMeasured observation. ^r';
 const t=interactiveVault({'Projects/P.md':project,'Writing/P.md':draft,'Records/D.md':source},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();button('写作').click();button('启用写作练习').click();await flushUi();button('确认启用').click();await flushUi();await flushUi();
 button('添加素材').click();await flushUi();
 const input=document.querySelector<HTMLInputElement>('[name=source]')!;input.value='[[Records/D#^r]]';
 document.querySelector<HTMLTextAreaElement>('[name=purpose]')!.value='Tests the performance hypothesis';
 document.querySelector<HTMLSelectElement>('[name=section]')!.value='experiments';
 (document.querySelector('[data-action=save]') as HTMLElement).click();await flushUi();await flushUi();expect(document.querySelector('.rw-writing-material')?.textContent).toContain('Tests the performance hypothesis');
 button('编辑关联').click();await flushUi();document.querySelector<HTMLSelectElement>('[name=section]')!.value='method';(document.querySelector('[data-action=save]') as HTMLElement).click();await flushUi();await flushUi();
 expect(document.querySelector('.rw-writing-material')?.textContent).toContain('method');button('移除关联').click();await flushUi();
 (document.querySelector('.modal-content [data-action=save]') as HTMLElement).click();await flushUi();await flushUi();expect(document.querySelector('.rw-writing-material')).toBeNull();expect(t.contents.get('Records/D.md')).toBe(source);v.onunload();
});
it('retains summary input when the source is modified externally during editing',async()=>{
 setupDom();const t=interactiveVault({'Projects/P.md':project,'Writing/P.md':draft},['Writing','Projects']);const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();button('写作').click();button('编辑主张').click();await flushUi();
 const input=document.querySelector<HTMLTextAreaElement>('[name=centralClaim]')!;input.value='A candidate claim';t.contents.set('Writing/P.md',draft+'External prose');
 (document.querySelector('[data-action=save]') as HTMLElement).click();await flushUi();expect(document.querySelector('[role=alert]')?.textContent).toContain('冲突');expect(input.value).toBe('A candidate claim');expect(t.contents.get('Writing/P.md')).toContain('External prose');v.onunload();
});
it('restores the default draft when navigating back to a writing page with no explicit selection',async()=>{
 setupDom();const t=interactiveVault({'Projects/P.md':project,'Writing/A.md':draft,'Writing/B.md':draft},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();
 await v.setState({projectPath:'Projects/P.md',panel:'writing'},{history:false});
 await v.setState({projectPath:'Projects/P.md',panel:'writing',writing:{selectedPath:'Writing/B.md'}},{history:false});
 await v.setState({projectPath:'Projects/P.md',panel:'writing'},{history:false});
 expect(document.querySelector('[data-writing-title]')?.textContent).toBe('A');v.onunload();
});
it('associates an untyped existing note through an explicit searchable picker',async()=>{
 const {browser}=setupDom();const untyped='---\ntags: [note]\ncustom: kept # comment\n---\n# Hardware definition\n\nKeep all original prose.\n';
 const t=interactiveVault({'Projects/P.md':project,'Writing/P.md':draft,'Writing/Definition.md':untyped,'Writing/Problem.md':'---\ntype: problem\n---\n# Q'},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();button('写作').click();button('关联已有稿件').click();await flushUi();
 const search=document.querySelector<HTMLInputElement>('[aria-label="搜索已有稿件"]');expect(search).not.toBeNull();
 expect(document.querySelector<HTMLInputElement>('[data-writing-path="Writing/P.md"] input')?.disabled).toBe(true);
 expect(document.querySelector('[data-writing-path="Writing/Problem.md"]')).toBeNull();
 search!.value='Definition';search!.dispatchEvent(new browser.Event('input',{bubbles:true}) as unknown as Event);
 document.querySelector<HTMLInputElement>('[data-writing-path="Writing/Definition.md"] input')!.click();
 expect(document.querySelector('.modal-content')?.textContent).toContain('设为稿件');expect(t.modify).not.toHaveBeenCalled();
 button('关联稿件').click();await flushUi();await flushUi();
 expect(document.querySelector('[data-writing-title]')?.textContent).toBe('Definition');
 const next=t.contents.get('Writing/Definition.md')!;expect(next).toContain('type: writing');expect(next).toContain('custom: kept # comment');expect(next).toContain('# Hardware definition\n\nKeep all original prose.\n');v.onunload();
});
it('cancels untyped-note association without modifying the note',async()=>{
 setupDom();const raw='# Existing draft\nOriginal';const t=interactiveVault({'Projects/P.md':project,'Writing/U.md':raw},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();button('写作').click();button('关联已有稿件').click();await flushUi();
 document.querySelector<HTMLInputElement>('[data-writing-path="Writing/U.md"] input')!.click();button('取消').click();
 expect(t.contents.get('Writing/U.md')).toBe(raw);expect(t.modify).not.toHaveBeenCalled();v.onunload();
});
it('rejects external edits made while the association picker is open',async()=>{
 setupDom();const raw='# Existing draft\nOriginal';const t=interactiveVault({'Projects/P.md':project,'Writing/U.md':raw},['Writing','Projects']);
 const v=new ResearchWorkbenchView({app:t.app} as unknown as WorkspaceLeaf,scope);await v.onOpen();button('写作').click();button('关联已有稿件').click();await flushUi();
 document.querySelector<HTMLInputElement>('[data-writing-path="Writing/U.md"] input')!.click();t.contents.set('Writing/U.md',raw+'\nExternal edit');button('关联稿件').click();await flushUi();
 expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('冲突');expect(t.contents.get('Writing/U.md')).toBe(raw+'\nExternal edit');expect(document.querySelector<HTMLInputElement>('[data-writing-path="Writing/U.md"] input')!.checked).toBe(true);v.onunload();
});
