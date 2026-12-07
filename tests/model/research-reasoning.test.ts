import { describe, expect, it } from 'vitest';
import { appendProgressRecord, parseProgressEntries, annotateProgressEntry } from '../../src/model/progress-markdown';
import { readValidationPlan, writeValidationPlan } from '../../src/model/validation-plan';
import type { ResearchReasoning } from '../../src/model/research-reasoning';

const draft = { id: 'round-one', date: '2026-11-30', time: '14:30', title: 'Baseline', body: 'Observed a stable result.\n\n```md\n##### 为什么做\nA literal example.\n```', project: { path: 'Projects/P.md', title: 'P' }, problem: { path: 'Problems/Q.md', title: 'Q' } };
const reasoning: ResearchReasoning = { claim: 'A explains the gain.', why: 'Other explanations remain.', method: 'Use a comparable control.', criteria: 'Interpret both possible outcomes.', interpretation: 'A is not yet supported.', next: 'Check B.', decision: 'revise', parents: [{ path: 'Journal/2026-11-29.md', entryId: 'parent-one', blockId: 'wb-progress-parent-one', title: 'Prior observation' }], linkReason: 'The prior result left the mechanism unclear.' };
const file = (content: string) => ({ path: 'Journal/2026-11-30.md', content });

describe('readable research reasoning', () => {
  it('round-trips reasoning and explicit parent block links without changing the observation body', () => {
    const result = appendProgressRecord('# Day\n\n## Research\n', { ...draft, reasoning });
    const entry = parseProgressEntries(file(result.content))[0];
    expect(entry.reasoning).toEqual(reasoning); expect(entry.body).toBe(draft.body); expect(entry.blockId).toBe('wb-progress-round-one');
    expect(result.content).toContain('##### 如何理解\n\nA is not yet supported.');
    expect(result.content).toContain('[[Journal/2026-11-29#^wb-progress-parent-one|Prior observation]]');
    expect(appendProgressRecord(result.content, { ...draft, reasoning }).content).toBe(result.content);
  });
  it('reads updated visible parent links after a source daily note is renamed', () => {
    const result = appendProgressRecord('## Research\n', { ...draft, reasoning });
    const renamed = result.content.replace('[[Journal/2026-11-29#^', '[[Archive/2026-11-29#^');
    expect(parseProgressEntries(file(renamed))[0].reasoning?.parents?.[0].path).toBe('Archive/2026-11-29.md');
  });
  it('supplements a legacy record with a stable ID and keeps its original body/date/link semantics', () => {
    const raw = '## Research\n\n### 09:20 · Existing [[Problems/Q]]\n\nOriginal observation [[Projects/P]].\n\n### Reference\nKeep reference.\n';
    const source = file(raw); const entry = parseProgressEntries(source)[0];
    const result = annotateProgressEntry(source, entry, reasoning, { id: 'legacy-new', at: '2026-11-30T16:00:00Z' });
    const parsed = parseProgressEntries(file(result.content))[0];
    expect(parsed).toMatchObject({ id: 'legacy-new', blockId: 'wb-progress-legacy-new', date: '2026-11-30', time: '09:20', body: 'Original observation [[Projects/P]].', explicitAssociations: false, reasoning });
    expect(result.content).toContain('### 09:20 · Existing [[Problems/Q]]'); expect(result.content).toContain('### Reference\nKeep reference.');
  });
  it('preserves prior reasoning revisions and does not change the original observation', () => {
    const first = appendProgressRecord('## Research\n', { ...draft, reasoning }); const source = file(first.content); const original = parseProgressEntries(source)[0];
    const updated = annotateProgressEntry(source, original, { ...reasoning, interpretation: 'A remains uncertain.', decision: 'pause' }, { at: '2026-11-30T16:00:00Z' });
    const entry = parseProgressEntries(file(updated.content))[0];
    expect(entry.body).toBe(draft.body); expect(entry.reasoning?.decision).toBe('pause'); expect(entry.reasoningRevisions?.[0].reasoning).toEqual(reasoning);
    expect(entry.reasoningUpdatedAt).toBe('2026-11-30T16:00:00Z');
  });
  it('rejects a changed observation and ambiguous legacy source instead of replacing another record', () => {
    const first = appendProgressRecord('## Research\n', { ...draft, reasoning }); const original = parseProgressEntries(file(first.content))[0];
    expect(() => annotateProgressEntry(file(first.content.replace('Observed a stable result.', 'An external edit.')), original, reasoning, { at: '2026-11-30T16:00:00Z' })).toThrow('变化');
    const duplicated = file('## Research\n\n### [[Problems/Q]]\n\n#### 09:20\n\nSame.\n\n#### 09:20\n\nSame.\n');
    expect(() => annotateProgressEntry(duplicated, parseProgressEntries(duplicated)[0], reasoning, { id: 'legacy-new', at: '2026-11-30T16:00:00Z' })).toThrow();
  });
});

describe('problem validation plans', () => {
  it('manages an owned plan block and preserves existing manual sections and code examples', () => {
    const raw = '---\ntype: problem\n---\n# Q\n\n## Validation Plan\n\nKeep this manual explanation.\n\n```md\n## Validation Plan\n```\n\n## Next Step\n\n- [ ] Existing action\n';
    const plan = { claim: 'A matters.', why: 'A confound remains.', method: 'Compare controlled configurations.', criteria: 'Consider positive and negative results.' };
    const saved = writeValidationPlan(raw, plan);
    expect(readValidationPlan(saved)).toEqual(plan); expect(saved).toContain('Keep this manual explanation.'); expect(saved).toContain('```md\n## Validation Plan\n```'); expect(saved).toContain('- [ ] Existing action');
    expect(writeValidationPlan(saved, { ...plan, why: 'A new uncertainty.' }).split('<!-- workbench-validation-plan -->')).toHaveLength(2);
  });
});

it('ignores validation marker examples in frontmatter and retains CRLF inside multiline fields', () => {
  const raw = '---\nexample: |\n  <!-- workbench-validation-plan -->\n  ### 待检验判断\n  Literal example\n  <!-- /workbench-validation-plan -->\ntype: problem\n---\n# Q\n'.replace(/\n/g, '\r\n');
  expect(readValidationPlan(raw)).toEqual({});
  const saved = writeValidationPlan(raw, { method: 'First line\nSecond line' });
  expect(saved.startsWith(raw)).toBe(true);
  expect(readValidationPlan(saved).method).toBe('First line\nSecond line');
  expect(saved.replace(/\r\n/g, '')).not.toContain('\n');
});

it('keeps fenced, inline-code and commented parent examples out of explicit relationships', async () => {
  const { readReasoning } = await import('../../src/model/research-reasoning');
  const example = '[[Journal/2026-11-29#^wb-progress-example-one|Example]]';
  const raw = '<!-- workbench-reasoning:round-one -->\n\n##### 承接记录\n\n```md\n- '+example+'\n```\n\n`'+example+'`\n\nText <!-- '+example+' -->\n\n<!--\n'+example+'\n-->\n\n- [[Journal/2026-11-28#^wb-progress-actual-one|Actual]]\n\n<!-- /workbench-reasoning:round-one -->';
  expect(readReasoning(raw, 'round-one')?.reasoning.parents).toEqual([{ path: 'Journal/2026-11-28.md', entryId: 'actual-one', blockId: 'wb-progress-actual-one', title: 'Actual' }]);
});
