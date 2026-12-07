import { expect, it } from 'vitest';
import { memoryVault } from '../helpers/memory-vault';
import { sha256 } from '../../src/ui/vault-writes';
import { saveWritingChange, createWritingNote } from '../../src/ui/writing-writes';
const scope={writingDirectories:['Writing'],templatePaths:[]};
const raw='---\ntype: writing\ncustom: kept # comment\nproject: "[[Projects/P]]"\n---\n# Introduction\nKeep this exactly.\n';
it('keeps YAML comments and manuscript while editing only writing metadata',async()=>{
 const t=memoryVault({'Writing/P.md':raw,'Records/D.md':'Observation','Library/P.md':'Evidence'},['Writing']);
 await saveWritingChange(t.app,'Writing/P.md',sha256(raw),{kind:'summary',patch:{centralClaim:'A hypothesis',stage:'framing'}},scope);
 const next=t.contents.get('Writing/P.md')!;expect(next).toContain('custom: kept # comment');expect(next).toContain('# Introduction\nKeep this exactly.\n');expect(next).toContain('central_claim: A hypothesis');
 expect(t.contents.get('Records/D.md')).toBe('Observation');expect(t.contents.get('Library/P.md')).toBe('Evidence');
 await expect(saveWritingChange(t.app,'Writing/P.md',sha256(raw),{kind:'initialize'},scope)).rejects.toThrow('冲突');
});
it('rejects excluded paths, template targets and changed note types',async()=>{
 const t=memoryVault({'Writing/P.md':raw,'Writing/T.md':raw,'Other/P.md':raw},['Writing']);
 for(const [path,s] of [['Other/P.md',scope],['Writing/T.md',{...scope,templatePaths:['Writing/T.md']}]] as const) await expect(saveWritingChange(t.app,path,sha256(raw),{kind:'initialize'},{...s,templatePaths:[...s.templatePaths]})).rejects.toThrow();
 t.contents.set('Writing/P.md',raw.replace('type: writing','type: project'));
 await expect(saveWritingChange(t.app,'Writing/P.md',sha256(t.contents.get('Writing/P.md')!),{kind:'initialize'},scope)).rejects.toThrow();expect(t.modify).not.toHaveBeenCalled();
});
it('creates a minimal draft in the configured existing folder and refuses collisions',async()=>{
 const t=memoryVault({'Projects/P.md':'---\ntype: project\n---\n# P'},['Writing']);
 const input={title:'Paper',directory:'Writing',projectPath:'Projects/P.md',kind:'paper'};
 expect(await createWritingNote(t.app,input,scope)).toBe('Writing/Paper.md');
 expect(t.contents.get('Writing/Paper.md')).toContain('type: writing');
 await expect(createWritingNote(t.app,input,scope)).rejects.toThrow();
 await expect(createWritingNote(t.app,{...input,title:'../escape'},scope)).rejects.toThrow();expect(t.contents.size).toBe(2);
});
