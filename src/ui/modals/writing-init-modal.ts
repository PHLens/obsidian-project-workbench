import type { App } from 'obsidian';
import type { WritingInitPlan } from '../../model/writing-types';
import { WritingFormModal } from './writing-form-modal';
export class WritingInitModal extends WritingFormModal {
 constructor(app:App,private readonly plan:WritingInitPlan,private readonly submit:()=>Promise<void>){super(app);}
 onOpen():void{
  this.titleEl.setText('启用写作练习 · 预览');this.contentEl.addClass('rw-modal-form');
  this.contentEl.createEl('p',{text:'保留现有正文，只添加以下缺失的练习结构。'});
  const list=this.contentEl.createEl('ul');this.plan.additions.forEach(text=>list.createEl('li',{text}));
  const detail=this.contentEl.createEl('details');detail.createEl('summary',{text:'查看启用后的全文'});detail.createEl('pre',{cls:'rw-writing-preview',text:this.plan.content});
  this.actions('确认启用',this.submit);
 }
}
