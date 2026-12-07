import { Modal, type App } from 'obsidian';
import { parseNote } from '../model/frontmatter';
import { isPathInDirectories } from '../model/data-scope';
import { importWritingMaterials, readWritingLab, planWritingInitialization } from '../model/writing-markdown';
import { scanMarkdownLines, markdownHeading, markdownHeadingText } from '../model/markdown-structure';
import { type WritingMaterial, type WritingRegion, type WritingStage, WRITING_STAGES } from '../model/writing-types';
import type { VaultFile } from '../model/types';
import { ResearchTextModal } from './modals/research-text-modal';
import { WritingAssociateModal } from './modals/writing-associate-modal';
import { resolveAssociationPath, stringLinks } from '../model/inbox';
import { titleFor } from '../model/frontmatter';
import { WritingCreateModal } from './modals/writing-create-modal';
import { WritingInitModal } from './modals/writing-init-modal';
import { WritingMaterialModal } from './modals/writing-material-modal';
import { WritingFormModal } from './modals/writing-form-modal';
import { createWritingNote, saveWritingChange, type WritingScope, type WritingChange } from './writing-writes';
import { openWritingSource } from './writing-sources';
import { sha256 } from './vault-writes';
interface WritingControllerOptions { scope:()=>WritingScope; projectPath:()=>string; files:()=>VaultFile[]; saved:(path:string)=>Promise<void>; }
export class WritingController {
 private dialogs=new Set<Modal>();private disposed=false;
 constructor(private readonly app:App,private readonly options:WritingControllerOptions){}
 private show(modal:Modal):void{if(this.disposed)return;this.dialogs.add(modal);const closed=modal.onClose.bind(modal);modal.onClose=()=>{closed();this.dialogs.delete(modal);};modal.open();}
 dispose():void{this.disposed=true;this.dialogs.forEach(m=>m.close());this.dialogs.clear();}
 private async read(path:string){const scope=this.options.scope();if(!isPathInDirectories(path,scope.writingDirectories)||scope.templatePaths.includes(path))throw new Error('稿件已离开写作目录。');const file=this.app.vault.getFileByPath(path);if(!file)throw new Error('稿件已不存在。');const content=await this.app.vault.read(file);if(parseNote({path,content}).frontmatter.type!=='writing')throw new Error('文件已不是稿件。');return {file,content,hash:sha256(content),snapshot:readWritingLab({path,content})};}
 private async save(path:string,hash:string,change:WritingChange){if(this.disposed)throw new Error('写作工作区已关闭，请重新打开。');await saveWritingChange(this.app,path,hash,change,this.options.scope());await this.options.saved(path);}
 create():void{const projectPath=this.options.projectPath();this.show(new WritingCreateModal(this.app,this.options.scope().writingDirectories,async input=>{if(this.disposed)throw new Error('工作区已关闭。');const path=await createWritingNote(this.app,{...input,projectPath},this.options.scope());await this.options.saved(path);}));}
 async associate():Promise<void>{
  const projectPath = this.options.projectPath(), scope = this.options.scope(), files = this.options.files();
  const candidates = files.flatMap(file => {
    if (!isPathInDirectories(file.path, scope.writingDirectories) || scope.templatePaths.includes(file.path)) return [];
    try {
      const note = parseNote(file), fm = note.frontmatter;
      const needsType = fm.type == null || (typeof fm.type === 'string' && !fm.type.trim());
      if ((!needsType && fm.type !== 'writing') || fm.archived === true || fm.archived === 'true' || fm.status === 'archived') return [];
      return [{ path: file.path, title: titleFor(note), needsType, hash: sha256(file.content),
        associated: [...stringLinks(fm.project), ...stringLinks(fm.projects)].some(link => resolveAssociationPath(link, files) === projectPath) }];
    } catch { return []; }
  }).sort((a, b) => a.title.localeCompare(b.title));
  this.show(new WritingAssociateModal(this.app, candidates, async path => {
    const candidate = candidates.find(item => item.path === path);
    if (!candidate || candidate.associated) throw new Error('请选择尚未关联的稿件。');
    await this.save(path, candidate.hash, { kind: 'associate', projectPath, adopt: candidate.needsType });
  }));
 }
 async initialize(path:string):Promise<void>{const current=await this.read(path);const plan=planWritingInitialization(current.content);this.show(new WritingInitModal(this.app,plan,()=>this.save(path,current.hash,{kind:'initialize'})));}
 async importMaterials(path:string):Promise<void>{const current=await this.read(path);const content=importWritingMaterials(current.content);this.show(new WritingInitModal(this.app,{content,additions:['将原有素材关联加入 Materials；原属性和来源笔记均保留。'],changed:content!==current.content},()=>this.save(path,current.hash,{kind:'import-materials'})));}
 async editSummary(path:string):Promise<void>{const current=await this.read(path),s=current.snapshot;this.show(new ResearchTextModal(this.app,'论文主张与读者',[
  {key:'centralClaim',label:'候选主张',description:'准备论证什么？尚未验证的判断保持为假设。',value:s.centralClaim},
  {key:'audience',label:'读者',description:'读者需要被说服或理解什么？',value:s.audience},
  {key:'stage',label:'当前写作阶段',description:WRITING_STAGES.join(' / '),value:s.stage??'framing'},
 ],async values=>{if(!WRITING_STAGES.includes(values.stage as WritingStage))throw new Error('请选择有效写作阶段。');await this.save(path,current.hash,{kind:'summary',patch:{...values,stage:values.stage as WritingStage}});}));}
 async editArgument(path:string):Promise<void>{const current=await this.read(path);this.show(new ResearchTextModal(this.app,'论证主线',[
  {key:'supportingClaims',label:'支撑主张',description:'哪些较小的命题共同支持核心主张？',value:current.snapshot.argument.supportingClaims},
  {key:'evidenceGaps',label:'证据缺口',description:'还缺少什么证据？哪些替代解释未排除？',value:current.snapshot.argument.evidenceGaps},
 ],values=>this.save(path,current.hash,{kind:'argument',patch:values})));}
 async material(path:string,initial?:WritingMaterial):Promise<void>{const current=await this.read(path);const fresh=initial?current.snapshot.materials.find(item=>item.id===initial.id):undefined;if(initial&&!fresh)throw new Error('素材关联已不存在，请重新加载。');this.show(new WritingMaterialModal(this.app,fresh,value=>this.save(path,current.hash,{kind:'material',change:{action:'upsert',value}}),path));}
 async removeMaterial(path:string,id:string):Promise<void>{const current=await this.read(path);class Remove extends WritingFormModal {constructor(app:App,private submit:()=>Promise<void>){super(app);}onOpen(){this.titleEl.setText('移除素材关联');this.contentEl.createEl('p',{text:'只从当前稿件移除关联，原始笔记继续保留。'});this.actions('移除关联',this.submit);}}
  this.show(new Remove(this.app,()=>this.save(path,current.hash,{kind:'material',change:{action:'remove',id}})));}
 async open(path:string,region?:WritingRegion):Promise<void>{const current=await this.read(path);let line=region?current.snapshot.regionLines[region]:undefined;
  if(region==='manuscript'){const row=scanMarkdownLines(current.content).find(row=>{const h=markdownHeading(row);return h&&['Introduction','正文'].includes(markdownHeadingText(h));});if(row)line=row.line;}
  if(region&&line===undefined)throw new Error('写作区块已不存在，请在原文整理或启用练习。');
  await this.app.workspace.getLeaf('tab').openFile(current.file,line===undefined?undefined:{eState:{line}});
 }
 async source(path:string,link:string):Promise<void>{await openWritingSource(this.app,link,path);}
}
