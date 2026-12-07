import type { App } from 'obsidian';
import { parseDocument, stringify } from 'yaml';
import { parseNote } from '../model/frontmatter';
import { isPathInDirectories } from '../model/data-scope';
import { stringLinks } from '../model/inbox';
import { importWritingMaterials, planWritingInitialization, writeWritingPractice, writeWritingArgument, writeWritingMaterial } from '../model/writing-markdown';
import { WRITING_STAGES, type WritingStage, type WritingPractice, type WritingSection, type WritingMaterial } from '../model/writing-types';
import { assertExpectedHash, sha256, validateMarkdownPath, type WriteResult } from './vault-writes';
export interface WritingScope { writingDirectories: string[]; templatePaths: string[]; }
export type WritingChange = {kind:'initialize'} | {kind:'import-materials'} | {kind:'summary';patch:{centralClaim?:string;audience?:string;stage?:WritingStage}} | {kind:'argument';patch:{supportingClaims?:string;evidenceGaps?:string}} | {kind:'practice';section:WritingSection;patch:Partial<WritingPractice>} | {kind:'material';change:{action:'upsert';value:WritingMaterial}|{action:'remove';id:string}} | {kind:'associate';projectPath:string;adopt?:boolean};
function check(path:string,scope:WritingScope):void{
 validateMarkdownPath(path);
 if(path.startsWith('/')||path.includes('\\')||path.split('/').some(p=>p==='.')||!isPathInDirectories(path,scope.writingDirectories)||scope.templatePaths.includes(path))throw new Error('稿件已离开配置范围或属于模板，请重新加载。');
}
function patchYaml(raw:string,patch:Record<string,unknown>,allowCreate=false):string {
 const m=/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(raw);if(!m){if(!allowCreate || /^---[ \t]*(?:\r?\n|$)/.test(raw))throw new Error('稿件缺少有效 YAML。');const eol=raw.includes('\r\n')?'\r\n':'\n';return '---'+eol+stringify(patch).trimEnd().replace(/\r?\n/g,eol)+eol+'---'+eol+raw;}
 const doc=parseDocument(m[1]);if(doc.errors.length||(doc.toJS()!=null&&(typeof doc.toJS()!=='object'||Array.isArray(doc.toJS()))))throw new Error('稿件 YAML 无效。');
 for(const [k,v] of Object.entries(patch))if(v!==undefined)doc.set(k,v);
 const eol=raw.includes('\r\n')?'\r\n':'\n';
 return '---'+eol+String(doc).replace(/\r?\n/g,eol).trimEnd()+eol+'---'+eol+raw.slice(m[0].length);
}
export async function saveWritingChange(app:App,path:string,expectedHash:string,change:WritingChange,scope:WritingScope):Promise<WriteResult>{
 check(path,scope);const file=app.vault.getFileByPath(path);if(!file)throw new Error('找不到稿件。');let nextHash=expectedHash,changed=false;
 if(change.kind==='associate'){validateMarkdownPath(change.projectPath);const p=app.vault.getFileByPath(change.projectPath);if(!p||parseNote({path:p.path,content:await app.vault.read(p)}).frontmatter.type!=='project')throw new Error('项目已不存在。');}
 await app.vault.process(file,raw=>{
  check(path,scope);if(file.path!==path)throw new Error('稿件已移动，请重新加载。');assertExpectedHash(raw,expectedHash);
  const fm=parseNote({path,content:raw}).frontmatter;const untyped=fm.type==null||(typeof fm.type==='string'&&!fm.type.trim());if(fm.type!=='writing'&&!(change.kind==='associate'&&change.adopt&&untyped))throw new Error('文件已不是稿件。');let next=raw;
  switch(change.kind){
   case 'import-materials':next=importWritingMaterials(raw);break;
   case 'initialize':next=planWritingInitialization(raw).content;break;
   case 'summary':if(change.patch.stage&&!WRITING_STAGES.includes(change.patch.stage))throw new Error('写作阶段无效。');next=patchYaml(raw,{central_claim:change.patch.centralClaim,audience:change.patch.audience,writing_stage:change.patch.stage});break;
   case 'argument':next=writeWritingArgument(raw,change.patch);break;
   case 'practice':next=writeWritingPractice(raw,change.section,change.patch);break;
   case 'material':next=writeWritingMaterial(raw,change.change);break;
   case 'associate':{const link='[['+change.projectPath.replace(/\.md$/,'')+']]';const existing=[...stringLinks(fm.project),...stringLinks(fm.projects)];next=patchYaml(raw,{...(untyped?{type:'writing'}:{}),projects:[...new Set([...existing,link])]},change.adopt);break;}
  }
  changed=next!==raw;nextHash=sha256(next);return next;
 });return {path,changed,oldHash:expectedHash,newHash:nextHash};
}
export async function createWritingNote(app:App,input:{title:string;directory:string;projectPath:string;kind:string},scope:WritingScope):Promise<string>{
 const title=input.title.trim();if(!title||title==='.'||title==='..'||/[\\/:*?"<>|\[\]#\r\n]/.test(title))throw new Error('稿件名称无效，请使用普通文件名。');
 if(!scope.writingDirectories.includes(input.directory))throw new Error('请选择已配置的写作目录。');
 const folder=app.vault.getAbstractFileByPath(input.directory);if(!folder||!('children'in folder))throw new Error('写作目录不存在，请先创建目录。');
 const path=input.directory+'/'+title+'.md';check(path,scope);if(app.vault.getAbstractFileByPath(path))throw new Error('稿件已存在，请使用其他名称。');
 validateMarkdownPath(input.projectPath);const project=app.vault.getFileByPath(input.projectPath);
 if(!project||parseNote({path:project.path,content:await app.vault.read(project)}).frontmatter.type!=='project')throw new Error('项目已不存在。');
 if(!['paper','proposal','survey','report'].includes(input.kind))throw new Error('稿件类型无效。');
 await app.vault.create(path,'---\n'+stringify({type:'writing',title,kind:input.kind,status:'draft',tags:['research'],project:'[['+input.projectPath.replace(/\.md$/,'')+']]'}).trimEnd()+'\n---\n# '+title+'\n');return path;
}
