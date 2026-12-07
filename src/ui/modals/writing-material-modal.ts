import type { App } from 'obsidian';
import { WRITING_SECTIONS, type WritingMaterial } from '../../model/writing-types';
import { loadWritingSourceTargets, resolveWritingSource } from '../writing-sources';
import { WritingFormModal } from './writing-form-modal';
export class WritingMaterialModal extends WritingFormModal {
 constructor(app:App,private readonly initial:WritingMaterial|undefined,private readonly submit:(value:WritingMaterial)=>Promise<void>,private readonly writingPath=''){super(app);}
 onOpen():void{
  this.titleEl.setText(this.initial?'编辑素材关联':'添加写作素材');this.contentEl.addClass('rw-modal-form');
  const source=this.field('来源链接').createEl('input',{cls:'rw-modal-control',placeholder:'[[路径/笔记#标题]] 或 [[路径/笔记#^记录ID]]'});source.name='source';source.value=this.initial?.source??'';
  const search=this.field('查找已有笔记').createEl('input',{cls:'rw-modal-control',placeholder:'输入名称或路径'});search.name='search';
  const results=this.contentEl.createDiv({cls:'rw-writing-source-results'});const anchors=this.field('选取段落（可选）').createEl('select',{cls:'rw-modal-control'});anchors.name='anchor';anchors.createEl('option',{text:'先选择来源笔记',value:''});
  let generation=0;const files=this.app.vault.getMarkdownFiles();
  const choose=async(path:string)=>{const current=++generation;source.value='[['+path.replace(/\.md$/,'')+']]';results.empty();anchors.empty();
   try{const targets=await loadWritingSourceTargets(this.app,path);if(this.disposed||current!==generation)return;targets.forEach(t=>anchors.createEl('option',{value:t.link,text:t.label}));}
   catch(error){if(!this.disposed&&current===generation)anchors.createEl('option',{text:String(error),value:''});}
  };
  search.oninput=()=>{results.empty();const q=search.value.trim().toLocaleLowerCase();if(!q)return;
   files.filter(f=>f.path.toLocaleLowerCase().includes(q)).slice(0,20).forEach(file=>{const b=results.createEl('button',{cls:'rw-button',text:file.path});b.onclick=()=>void choose(file.path);});
  };
  anchors.onchange=()=>{if(anchors.value)source.value=anchors.value;};
  const section=this.field('用于哪个章节').createEl('select',{cls:'rw-modal-control'});section.name='section';for(const value of ['general',...WRITING_SECTIONS])section.createEl('option',{value,text:value==='general'?'未归位':value});section.value=this.initial?.section??'general';
  const purpose=this.field('支持、质疑或启发什么主张').createEl('textarea',{cls:'rw-modal-textarea'});purpose.name='purpose';purpose.rows=3;purpose.value=this.initial?.purpose??'';
  this.actions('保存',async()=>{
   const resolution=resolveWritingSource(source.value.trim(),this.app.vault.getMarkdownFiles(),this.writingPath);if(resolution.status!=='resolved')throw new Error('来源不存在或不唯一，请选择完整笔记路径。');
   const targets=await loadWritingSourceTargets(this.app,resolution.path!);if(resolution.subpath&&targets.filter(t=>t.link==='[['+resolution.path!.replace(/\.md$/,'')+'#'+resolution.subpath+']]').length!==1)throw new Error('来源段落不存在或不唯一。');
   const suffix=source.value.trim().match(/\|[^\]]*\]\]$/)?.[0]??']]';
   await this.submit({id:this.initial?.id??globalThis.crypto.randomUUID(),source:'[['+resolution.path!.replace(/\.md$/,'')+(resolution.subpath?'#'+resolution.subpath:'')+suffix,section:section.value as WritingMaterial['section'],purpose:purpose.value.trim()});
  });
 }
}
