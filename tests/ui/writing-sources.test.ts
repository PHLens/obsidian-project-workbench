import { expect, it, vi } from 'vitest';
import { resolveWritingSource, loadWritingSourceTargets, openWritingSource } from '../../src/ui/writing-sources';
import { memoryVault } from '../helpers/memory-vault';
import { resolveDataScope, allDataDirectories } from '../../src/model/data-scope';
it('normalizes optional writing scope and includes it in the cached data scope',()=>{
 expect(resolveDataScope().writingDirectories).toEqual([]);expect(allDataDirectories({writingDirectories:['Writing']})).toContain('Writing');
});
it('preserves anchors and rejects ambiguous source paths',()=>{
 const files=[{path:'Records/Day.md'},{path:'Library/Day.md'},{path:'Library/论文.md'}];
 expect(resolveWritingSource('[[Day]]',files).status).toBe('ambiguous');
 expect(resolveWritingSource('[[Records/Day#^record|Observation]]',files)).toMatchObject({status:'resolved',path:'Records/Day.md',subpath:'^record'});
 expect(resolveWritingSource('[[Library/论文#Summary]]',files)).toMatchObject({path:'Library/论文.md',subpath:'Summary'});
 expect(resolveWritingSource('[[Missing]]',files).status).toBe('missing');
});
it('loads only selected source anchors and never creates missing anchors',async()=>{
 const t=memoryVault({'Records/Day.md':'# Day\n## Research\nObservation. ^record\n```\n## Fake\n```','Library/Other.md':'Original'});
 const targets=await loadWritingSourceTargets(t.app,'Records/Day.md');expect(targets.map(x=>x.link)).toContain('[[Records/Day#^record]]');expect(targets.some(x=>x.label==='Fake')).toBe(false);
 const openLinkText=vi.fn();Object.assign(t.app,{workspace:{openLinkText},vault:{...t.app.vault,getMarkdownFiles:()=>[{path:'Records/Day.md'},{path:'Library/Other.md'}]}});
 await openWritingSource(t.app,'[[Records/Day#^record]]','Writing/P.md');expect(openLinkText).toHaveBeenCalledWith('Records/Day#^record','Writing/P.md',true);
 await expect(openWritingSource(t.app,'[[Records/Day#^missing]]','Writing/P.md')).rejects.toThrow();expect(t.modify).not.toHaveBeenCalled();
});
it('resolves a relative source against the writing note and keeps its block anchor',()=>{
 const files=[{path:'Records/Day.md'}];
 expect(resolveWritingSource('[[../Records/Day#^r]]',files,'Writing/P.md')).toMatchObject({status:'resolved',path:'Records/Day.md',subpath:'^r'});
 expect(resolveWritingSource('[[../../outside]]',files,'Writing/P.md').status).toBe('missing');
});
