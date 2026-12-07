import type { App } from 'obsidian';
import { WritingFormModal } from './writing-form-modal';
export class WritingCreateModal extends WritingFormModal {
 constructor(app:App,private readonly directories:string[],private readonly submit:(input:{title:string;directory:string;kind:string})=>Promise<void>){super(app);}
 onOpen():void{
  this.titleEl.setText('新建稿件');this.contentEl.addClass('rw-modal-form');
  const title=this.field('稿件名称').createEl('input',{cls:'rw-modal-control'});title.name='title';
  const directory=this.field('保存目录').createEl('select',{cls:'rw-modal-control'});directory.name='directory';this.directories.forEach(value=>directory.createEl('option',{value,text:value}));
  const kind=this.field('稿件类型').createEl('select',{cls:'rw-modal-control'});kind.name='kind';for(const [value,text]of [['paper','论文'],['proposal','研究提案'],['survey','综述'],['report','报告']])kind.createEl('option',{value,text});
  this.actions('创建稿件',()=>this.submit({title:title.value,directory:directory.value,kind:kind.value}));
 }
}
