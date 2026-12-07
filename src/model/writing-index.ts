import { isPathInDirectories } from './data-scope';
import { parseNote } from './frontmatter';
import { stringLinks, resolveAssociationPath } from './inbox';
import { readWritingLab } from './writing-markdown';
import type { VaultFile } from './types';
import type { WritingLabSnapshot } from './writing-types';
export function buildWritingIndex(files:VaultFile[],options:{projectPath:string;writingDirectories:string[]}):WritingLabSnapshot[]{
 return files.filter(f=>isPathInDirectories(f.path,options.writingDirectories)).flatMap(file=>{
  try{const fm=parseNote(file).frontmatter; if(fm.type!=='writing'||fm.archived===true||fm.status==='archived')return [];
   if(![...stringLinks(fm.project),...stringLinks(fm.projects)].some(link=>resolveAssociationPath(link,files)===options.projectPath))return [];
   return [readWritingLab(file)];
  }catch{return [];}
 }).sort((a,b)=>a.title.localeCompare(b.title));
}
