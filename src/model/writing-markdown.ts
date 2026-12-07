import { stringLinks } from './inbox';
import { parseNote, titleFor } from './frontmatter';
import { scanMarkdownLines, markdownHeading, markdownHeadingText, ownedMarkdownBlock, readMarkdownFields } from './markdown-structure';
import type { VaultFile } from './types';
import { WRITING_SECTIONS, WRITING_STAGES, WRITING_GUIDES, type WritingRegion, type WritingSection, type WritingMaterial, type WritingPractice, type WritingLabSnapshot, type WritingInitPlan } from './writing-types';
const regions: WritingRegion[] = ['argument', ...WRITING_SECTIONS, 'materials', 'manuscript'];
const labels = [['currentExercise','Current exercise'],['state','State'],['outline','Outline'],['attempt','Prose attempt'],['evidenceGap','Evidence and gaps'],['feedback','Feedback'],['nextRevision','Next revision']] as const;
const argumentLabels = [['supportingClaims','Supporting claims'],['evidenceGaps','Evidence gaps']] as const;
const materialLabels = [['source','Source'],['section','Section'],['purpose','Purpose']] as const;
const marker = (id: string, close = false) => `<!-- ${close ? '/' : ''}workbench-writing:${id} -->`;
const block = (raw: string, id: string) => ownedMarkdownBlock(raw, marker(id), marker(id,true), true);
const eolOf = (raw: string) => raw.includes('\r\n') ? '\r\n' : '\n';
function inspect(raw: string): void {
  const rows=scanMarkdownLines(raw);
  if(rows.at(-1)?.openAfter) throw new Error('原文存在未闭合的代码块、注释或 YAML。');
  const bounds=regions.flatMap(id=>{const b=block(raw,id);return b?[b]:[];}).sort((a,b)=>a.start-b.start);
  for(let i=1;i<bounds.length;i++) if(bounds[i].start<bounds[i-1].end) throw new Error('写作区块重叠，请检查原文。');
}
function renderBlock(id: string, body: string, eol: string): string { return [marker(id),body.trimEnd(),marker(id,true),''].join(eol); }
function fieldsText(fields: ReadonlyArray<readonly [string,string]>, values: Record<string, unknown>): string {
  return fields.flatMap(([key,label])=>[`#### ${label}`,'',String(values[key]??''),'']).join('\n');
}
function replaceBlock(raw: string,id: string,body: string): string {
  inspect(raw); const b=block(raw,id); if(!b) throw new Error('请先启用写作练习。');
  return raw.slice(0,b.start)+renderBlock(id,body.replace(/\r?\n/g,eolOf(raw)),eolOf(raw))+raw.slice(b.end);
}
// Patch only selected fields so manually added prose and unknown headings survive.
function patchFields(raw: string, fields: ReadonlyArray<readonly [string,string]>, patch: Record<string,unknown>): string {
  let result=raw; const eol=eolOf(raw);
  for(const [key,label] of fields) {
    if(patch[key]===undefined) continue;
    const text=String(patch[key]);
    if(scanMarkdownLines(text,false).at(-1)?.openAfter || text.includes('workbench-writing:')) throw new Error('字段含未闭合 Markdown 或保留的写作区块标记。');
    const rows=scanMarkdownLines(result,false), headings=rows.filter(row=>{const h=markdownHeading(row);return h?.[1].length===4&&markdownHeadingText(h)===label;});
    if(headings.length>1) throw new Error('写作字段重复，请在原文中整理。');
    const h=headings[0]; const rendered=text.replace(/\r?\n/g,eol)+eol+eol;
    if(h){const end=rows.find(row=>row.start>=h.end&&!!markdownHeading(row)&&markdownHeading(row)![1].length<=4)?.start??result.length; result=result.slice(0,h.end)+eol+rendered+result.slice(end);}
    else result=result.trimEnd()+eol+eol+'#### '+label+eol+eol+rendered;
  }
  return result;
}
export function planWritingInitialization(raw: string): WritingInitPlan {
  inspect(raw); let content=raw; const additions:string[]=[]; const eol=eolOf(raw);
  for(const id of regions) {
    if(block(raw,id)) continue;
    const title=id==='argument'?'Argument Map':id==='materials'?'Materials':id==='manuscript'?'Manuscript':id[0].toUpperCase()+id.slice(1)+' Practice';
    const matches=scanMarkdownLines(raw).filter(row=>{const h=markdownHeading(row);return h?.[1].length===2&&markdownHeadingText(h)===title;});
    if(matches.length>1) throw new Error('结构标题重复：'+title+'，请先整理原文。');
    const body=id==='argument'?fieldsText(argumentLabels,{}):WRITING_SECTIONS.includes(id as WritingSection)?'练习路径：'+WRITING_GUIDES[id as WritingSection]+'\n\n'+fieldsText(labels,{state:'todo'}):id==='manuscript'?'正文可保留在原位置；在这里链接已稳定的段落。':'';
    // Append instead of reparenting any pre-existing headings/prose.
    content+=(content.endsWith(eol+eol)?'':eol+eol)+(matches.length?'':'## '+title+eol+eol)+renderBlock(id,body.replace(/\n/g,eol),eol);
    additions.push(title);
  }
  return {content,additions,changed:content!==raw};
}
export function readWritingLab(file: VaultFile): WritingLabSnapshot {
  const note=parseNote(file), fm=note.frontmatter;
  const result:WritingLabSnapshot={path:file.path,title:titleFor(note),kind:typeof fm.kind==='string'?fm.kind:undefined,
    stage:WRITING_STAGES.includes(fm.writing_stage as never)?fm.writing_stage as WritingLabSnapshot['stage']:undefined,
    centralClaim:typeof fm.central_claim==='string'?fm.central_claim:'',audience:typeof fm.audience==='string'?fm.audience:'',
    initialized:false,argument:{supportingClaims:'',evidenceGaps:''},practice:{introduction:{},method:{},experiments:{}},materials:[],diagnostics:[],regionLines:{}};
  try {
    inspect(file.content);
    for(const id of regions){const b=block(file.content,id);if(!b)continue;result.regionLines[id]=file.content.slice(0,b.start).split('\n').length-1;
      if(id==='argument') Object.assign(result.argument,readMarkdownFields(b.body,4,argumentLabels));
      if(WRITING_SECTIONS.includes(id as WritingSection)) result.practice[id as WritingSection]=readMarkdownFields(b.body,4,labels) as WritingPractice;
    }
    const mb=block(file.content,'materials');
    if(mb){const rows=scanMarkdownLines(mb.body,false); const ids=rows.flatMap(row=>{const m=row.outside?row.text.trim().match(/^<!-- workbench-writing:material:([\w-]+) -->$/):null;return m?[m[1]]:[];});
      const ends=rows.filter(row=>row.outside&&/^<!-- \/workbench-writing:material:/.test(row.text.trim()));
      if(ids.length!==new Set(ids).size || ends.length!==ids.length) throw new Error('素材标记重复或不完整。');
      let priorEnd=-1;
      for(const id of ids){const b=block(mb.body,'material:'+id);if(!b||b.start<priorEnd)throw new Error('素材区块重叠。');priorEnd=b.end;const values=readMarkdownFields(b.body,4,materialLabels);
        if(!values.source||!['general',...WRITING_SECTIONS].includes(values.section??'')) throw new Error('素材来源或章节无效：'+id);
        result.materials.push({id,source:values.source,section:values.section as WritingMaterial['section'],purpose:values.purpose??''});
      }
    }
    result.initialized=regions.every(id=>!!block(file.content,id));
  }catch(error){result.diagnostics.push(error instanceof Error?error.message:String(error));}
  result.legacyMaterials=stringLinks(fm.materials);
  if(fm.materials) result.diagnostics.push('存在旧的 frontmatter materials；原值已保留，请在原文检查并显式导入。');
  return result;
}
export function writeWritingPractice(raw:string,section:WritingSection,patch:Partial<WritingPractice>):string {
  if(!WRITING_SECTIONS.includes(section))throw new Error('写作章节无效。');
  if(patch.state&&!['todo','draft','ready'].includes(patch.state))throw new Error('练习状态无效。');
  const b=block(raw,section);if(!b)throw new Error('请先启用写作练习。');return replaceBlock(raw,section,patchFields(b.body,labels,patch));
}
export function writeWritingArgument(raw:string,patch:{supportingClaims?:string;evidenceGaps?:string}):string {
  const b=block(raw,'argument');if(!b)throw new Error('请先启用写作练习。');return replaceBlock(raw,'argument',patchFields(b.body,argumentLabels,patch));
}
export function writeWritingMaterial(raw:string,change:{action:'upsert';value:WritingMaterial}|{action:'remove';id:string}):string {
  const snapshot=readWritingLab({path:'writing.md',content:raw});if(snapshot.diagnostics.some(x=>!x.startsWith('存在旧')))throw new Error(snapshot.diagnostics.join('\n'));
  const mb=block(raw,'materials');if(!mb)throw new Error('请先启用写作练习。');
  const id=change.action==='remove'?change.id:change.value.id;if(!/^[\w-]+$/.test(id))throw new Error('素材 ID 无效。');
  const old=block(mb.body,'material:'+id);let next=mb.body;
  if(change.action==='remove'){if(!old)throw new Error('素材已不存在。');next=next.slice(0,old.start)+next.slice(old.end);}
  else {const v=change.value;if(!/^\[\[[^\r\n]+\]\]$/.test(v.source)||!['general',...WRITING_SECTIONS].includes(v.section))throw new Error('请选择有效素材链接和章节。');
    if(snapshot.materials.some(m=>m.id!==id&&m.source===v.source&&m.section===v.section))throw new Error('该章节已有同一素材。');
    const body=patchFields(old?.body ?? '',materialLabels,v as unknown as Record<string,unknown>);
    if(body.includes('workbench-writing:'))throw new Error('素材内容包含保留标记。');
    const text=renderBlock('material:'+id,body,eolOf(raw));
    next=old?next.slice(0,old.start)+text+next.slice(old.end):next.trimEnd()+eolOf(raw)+eolOf(raw)+text;
  }
  return replaceBlock(raw,'materials',next);
}

export function importWritingMaterials(raw:string):string {
 const snapshot=readWritingLab({path:'writing.md',content:raw});let next=raw;
 for(const source of snapshot.legacyMaterials??[]){if(snapshot.materials.some(m=>m.source===source))continue;let id='legacy-'+(snapshot.materials.length+1);while(readWritingLab({path:'writing.md',content:next}).materials.some(m=>m.id===id))id+='-next';
  next=writeWritingMaterial(next,{action:'upsert',value:{id,source,section:'general',purpose:'从原有稿件素材属性导入；用途待整理。'}});
 }return next;
}
