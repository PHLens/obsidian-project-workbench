import { expect, it } from 'vitest';
import { buildWritingIndex } from '../../src/model/writing-index';
it('indexes writing by scope and explicit unambiguous project association',()=>{
 const files=[{path:'Projects/A.md',content:'---\ntype: project\n---'}, {path:'Other/A.md',content:'---\ntype: project\n---'},
 {path:'Writing/One.md',content:'---\ntype: writing\nproject: "[[Projects/A]]"\n---\n# Intro'},
 {path:'Writing/Ambiguous.md',content:'---\ntype: writing\nproject: "[[A]]"\n---'},
 {path:'Outside/One.md',content:'---\ntype: writing\nproject: "[[Projects/A]]"\n---'}];
 const index=buildWritingIndex(files,{projectPath:'Projects/A.md',writingDirectories:['Writing']});
 expect(index.map(x=>x.path)).toEqual(['Writing/One.md']); expect(index[0].stage).toBeUndefined(); expect(index[0].initialized).toBe(false);
});
