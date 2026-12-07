import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readWritingLab } from '../../src/model/writing-markdown';
import { saveWritingChange } from '../../src/ui/writing-writes';
import { sha256 } from '../../src/ui/vault-writes';
import { memoryVault } from '../helpers/memory-vault';
it('resumes a complete writing example without confusing evidence gaps with observed results',async()=>{
 const raw=readFileSync('test-vault/Writing/Demo Paper.md','utf8');
 const source=readFileSync('test-vault/Library/Example Paper.md','utf8');
 const snapshot=readWritingLab({path:'Writing/Demo Paper.md',content:raw});
 expect(snapshot.initialized).toBe(true);expect(snapshot.practice.experiments.evidenceGap).toContain('not yet measured');
 expect(snapshot.materials.some(m=>m.source.includes('#^'))).toBe(true);
 const t=memoryVault({'Writing/Demo Paper.md':raw,'Library/Example Paper.md':source},['Writing']);
 await saveWritingChange(t.app,'Writing/Demo Paper.md',sha256(raw),{kind:'practice',section:'experiments',patch:{nextRevision:'Specify the control before collecting measurements.'}},{writingDirectories:['Writing'],templatePaths:[]});
 const reopened=readWritingLab({path:'Writing/Demo Paper.md',content:t.contents.get('Writing/Demo Paper.md')!});
 expect(reopened.practice.experiments.nextRevision).toBe('Specify the control before collecting measurements.');expect(t.contents.get('Library/Example Paper.md')).toBe(source);
});
