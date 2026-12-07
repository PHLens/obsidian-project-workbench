import { expect, it } from 'vitest';
import { planWritingInitialization, readWritingLab, writeWritingPractice, writeWritingMaterial } from '../../src/model/writing-markdown';
const draft = '---\ntype: writing\ncustom: kept # comment\n---\n# Introduction\n\nOriginal argument.\n';
it.each(['\n','\r\n'])('initializes without altering old prose and is idempotent (%j)', eol => {
 const original = draft.replace(/\n/g,eol); const first=planWritingInitialization(original);
 expect(first.content.startsWith(original)).toBe(true);
 expect(planWritingInitialization(first.content).content).toBe(first.content);
 expect(readWritingLab({path:'Writing/P.md',content:first.content}).initialized).toBe(true);
});
it('reads practice while retaining arbitrary manuscript and other practice text',()=>{
 const first=planWritingInitialization(draft).content;
 const next=writeWritingPractice(first,'introduction',{currentExercise:'Explain the gap',attempt:'A candidate explanation.',evidenceGap:'Needs measurements.'});
 expect(next).toContain(draft); expect(readWritingLab({path:'P.md',content:next}).practice.introduction).toMatchObject({attempt:'A candidate explanation.',evidenceGap:'Needs measurements.'});
});
it('adds and removes only the selected material and rejects duplicates',()=>{
 const raw=planWritingInitialization(draft).content;
 const a={id:'a',source:'[[Records/Day#^record|Observation]]',section:'experiments' as const,purpose:'Tests the claim'};
 const one=writeWritingMaterial(raw,{action:'upsert',value:a});
 const two=writeWritingMaterial(one,{action:'upsert',value:{...a,id:'b',section:'method'}});
 expect(readWritingLab({path:'P.md',content:two}).materials).toHaveLength(2);
 expect(()=>writeWritingMaterial(one,{action:'upsert',value:{...a,id:'c'}})).toThrow();
 const removed=writeWritingMaterial(two,{action:'remove',id:'a'});
 expect(readWritingLab({path:'P.md',content:removed}).materials.map(x=>x.id)).toEqual(['b']); expect(removed).toContain(draft);
});
it('ignores fake fenced headings and refuses incomplete or duplicate managed blocks',()=>{
 expect(planWritingInitialization(draft+'\n```md\n<!-- workbench-writing:argument -->\n```').changed).toBe(true);
 for(const suffix of ['\n```unfinished', '\n<!-- workbench-writing:argument -->', '\n<!-- /workbench-writing:argument -->']) expect(()=>planWritingInitialization(draft+suffix)).toThrow();
 const first=planWritingInitialization(draft).content;
 expect(()=>planWritingInitialization(first+'\n<!-- workbench-writing:argument -->\n<!-- /workbench-writing:argument -->')).toThrow();
});
it('preserves manually added material notes when reassigning its section',()=>{
 const raw=planWritingInitialization(draft).content;
 const item={id:'a',source:'[[Paper]]',section:'general' as const,purpose:'Support'};
 let one=writeWritingMaterial(raw,{action:'upsert',value:item});
 one=one.replace('<!-- /workbench-writing:material:a -->','#### My notes\n\nManual insight must survive.\n\n<!-- /workbench-writing:material:a -->');
 const next=writeWritingMaterial(one,{action:'upsert',value:{...item,section:'method'}});
 expect(next).toContain('#### My notes\n\nManual insight must survive.');
});
it.each(['```unclosed','<!-- unclosed'])('rejects malformed material content before modifying the lab (%s)',purpose=>{
 const raw=planWritingInitialization(draft).content;
 expect(()=>writeWritingMaterial(raw,{action:'upsert',value:{id:'a',source:'[[Paper]]',section:'general',purpose}})).toThrow();
});
it('exposes legacy material links and imports them explicitly without changing frontmatter',async()=>{
 const { importWritingMaterials }=await import('../../src/model/writing-markdown');
 const legacy='---\ntype: writing\nmaterials: ["[[Paper#Summary]]"] # preserve this property\n---\n# Intro\nOriginal.\n';
 const raw=planWritingInitialization(legacy).content;
 expect(readWritingLab({path:'P.md',content:raw}).legacyMaterials).toEqual(['[[Paper#Summary]]']);
 const next=importWritingMaterials(raw);expect(next).toContain(legacy);
 expect(readWritingLab({path:'P.md',content:next}).materials).toMatchObject([{source:'[[Paper#Summary]]',section:'general'}]);
 expect(importWritingMaterials(next)).toBe(next);
});
