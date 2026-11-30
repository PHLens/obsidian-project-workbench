import { describe, expect, it } from 'vitest';
import { buildResearchHistory, researchRecordKey, researchHistoryPage, validateResearchParents } from '../../src/model/research-history';
import type { ChangeSummary } from '../../src/model/types';

const record = (id: string, parents: string[] = []): ChangeSummary => ({ path: 'Journal/2026-11-30.md', title: id, entryId: id, blockId: 'wb-progress-' + id, date: '2026-11-30', time: '14:30', line: Number(id.match(/\d+/)?.[0] ?? 0), body: 'Observed result.', reasoning: parents.length ? { parents: parents.map(parent => ({ path: 'Journal/2026-11-30.md', entryId: parent, blockId: 'wb-progress-' + parent })), linkReason: 'A prior uncertainty remains.' } : undefined, source: { path: 'Journal/2026-11-30.md', kind: 'record' } });

describe('explicit research history graph', () => {
  it('does not infer causal edges from chronological proximity and marks incomplete reasoning', () => {
    const model = buildResearchHistory([record('round-1'), record('round-2')]);
    expect(model.edges).toEqual([]); expect(model.nodes).toHaveLength(2); expect(model.nodes[0].missing).toContain('为什么做');
  });
  it('retains explicit branches and merges with their recorded reason', () => {
    const rows = [record('round-1'), record('round-2', ['round-1']), record('round-3', ['round-1']), record('round-4', ['round-2', 'round-3'])];
    const model = buildResearchHistory(rows);
    expect(model.edges).toHaveLength(4); expect(model.edges.every(edge => edge.reason === 'A prior uncertainty remains.')).toBe(true);
    expect(model.nodes.find(node => node.key === researchRecordKey(rows[1]))?.lane).not.toBe(model.nodes.find(node => node.key === researchRecordKey(rows[2]))?.lane);
  });
  it('reports unavailable and duplicate identifiers without fabricating a match', () => {
    const a = record('round-1'), child = record('round-2', ['round-1', 'missing']);
    const model = buildResearchHistory([a, { ...a, line: 8 }, child]);
    expect(model.edges).toHaveLength(0); expect(model.issues.length).toBeGreaterThan(0); expect(model.nodes.filter(node => node.eligibleParent)).toHaveLength(1);
  });
  it('rejects self and cyclic writes and permits clearing a bad relationship', () => {
    const a = record('round-1'), b = record('round-2', ['round-1']);
    expect(() => validateResearchParents(a, b.reasoning!.parents!, [a, b])).toThrow();
    expect(() => validateResearchParents(a, [{ path: a.path, entryId: a.entryId!, blockId: a.blockId! }], [a, b])).toThrow();
    expect(() => validateResearchParents(a, [], [a, b])).not.toThrow();
  });
  it('bounds pages at forty records and retains access to cross-page parents', () => {
    const rows = Array.from({ length: 85 }, (_, index) => record('round-' + index, index ? ['round-' + (index - 1)] : []));
    const model = buildResearchHistory(rows), page = researchHistoryPage(model, 0);
    expect(page.nodes).toHaveLength(40); expect(page.totalPages).toBe(3); expect(researchHistoryPage(model, 2).nodes).toHaveLength(5);
    expect(model.edges).toHaveLength(84);
  });
});

it('excludes inconsistent native IDs from parent selection and relationship validation', () => {
  const inconsistent = { ...record('round-1'), entryId: 'wrong-id' };
  const model = buildResearchHistory([inconsistent]);
  expect(model.nodes[0].eligibleParent).toBe(false); expect(model.issues[0].message).toContain('不一致');
  expect(() => validateResearchParents(undefined, [{ path: inconsistent.path, entryId: 'wrong-id', blockId: inconsistent.blockId! }], [inconsistent])).toThrow();
});
it('resolves equivalent full-path and basename parents to one edge without a false cycle', () => {
  const parent = record('round-1'), child = record('round-2', ['round-1']);
  child.reasoning!.parents!.push({ ...child.reasoning!.parents![0], path: '2026-11-30.md' });
  const model = buildResearchHistory([parent, child]); expect(model.edges).toHaveLength(1); expect(model.issues).toEqual([]);
});
