import type { App } from 'obsidian';
import { scanMarkdownLines, markdownHeading, markdownHeadingText } from '../model/markdown-structure';
export interface WritingSourceResolution { status:'resolved'|'missing'|'ambiguous'|'missing-anchor'; path?:string; subpath?:string; }
function parts(link:string):{target:string;subpath?:string}|undefined{
 const m=/^\[\[([^\]\r\n|]+)(?:\|[^\]\r\n]*)?\]\]$/.exec(link.trim());if(!m)return undefined;
 const [target,...anchor]=m[1].split('#');return {target,subpath:anchor.length?anchor.join('#'):undefined};
}
export function resolveWritingSource(link:string,candidates:Array<{path:string}>,writingPath=''):WritingSourceResolution{
 const p=parts(link);if(!p||!p.target||p.target.startsWith('/')||p.target.includes('\\')||(!writingPath&&p.target.split('/').includes('..')))return {status:'missing'};
 let target=p.target.replace(/\.md$/,'');
 if(target.startsWith('./')||target.startsWith('../')){const path=writingPath.split('/').slice(0,-1);for(const part of target.split('/')){if(part==='..'){if(!path.length)return {status:'missing'};path.pop();}else if(part!=='.')path.push(part);}target=path.join('/');}
 const exact=candidates.filter(f=>f.path.replace(/\.md$/,'')===target);
 const matches=exact.length?exact:candidates.filter(f=>f.path.split('/').pop()?.replace(/\.md$/,'')===target);
 if(matches.length!==1)return {status:matches.length?'ambiguous':'missing'};
 return {status:'resolved',path:matches[0].path,subpath:p.subpath};
}
export async function loadWritingSourceTargets(app:App,path:string):Promise<Array<{link:string;label:string}>>{
 const file=app.vault.getFileByPath(path);if(!file)throw new Error('素材笔记已不存在。');
 const raw=await app.vault.read(file),base=path.replace(/\.md$/,'');
 const targets=[{link:'[['+base+']]',label:'整篇笔记'}];
 for(const row of scanMarkdownLines(raw)){
  const h=markdownHeading(row);if(h)targets.push({link:'[['+base+'#'+markdownHeadingText(h)+']]',label:markdownHeadingText(h)});
  const b=row.plain?/(?:^|\s)\^([A-Za-z0-9-]+)\s*$/.exec(row.text):null;
  if(b)targets.push({link:'[['+base+'#^'+b[1]+']]',label:row.text.replace(/\s*\^[\w-]+\s*$/,'').trim()||'^'+b[1]});
 }
 return targets;
}
export async function openWritingSource(app:App,source:string,writingPath:string):Promise<void>{
 let resolution=resolveWritingSource(source,app.vault.getMarkdownFiles(),writingPath);
 // Let Obsidian resolve explicit relative paths against the writing note, without guessing basenames.
 if(resolution.status==='missing') {const p=parts(source);const f=p&&app.metadataCache?.getFirstLinkpathDest?.(p.target,writingPath);if(f)resolution={status:'resolved',path:f.path,subpath:p!.subpath};}
 if(resolution.status!=='resolved'||!resolution.path)throw new Error(resolution.status==='ambiguous'?'素材链接不唯一，请选择完整路径。':'素材笔记已不存在，请修复链接。');
 if(resolution.subpath){const targets=await loadWritingSourceTargets(app,resolution.path);const key='[['+resolution.path.replace(/\.md$/,'')+'#'+resolution.subpath+']]';if(targets.filter(t=>t.link===key).length!==1)throw new Error('素材段落已不存在或不唯一，请修复链接。');}
 await app.workspace.openLinkText(resolution.path.replace(/\.md$/,'')+(resolution.subpath?'#'+resolution.subpath:''),writingPath,true);
}
