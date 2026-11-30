import type { ChangeSummary, ProjectSnapshot } from './types';
import { normalizeLink } from './types';
import type { ResearchParent } from './research-reasoning';
export interface ResearchHistoryNode { key: string; record: ChangeSummary; lane: number; missing: string[]; eligibleParent: boolean; }
export interface ResearchHistoryEdge { from: string; to: string; reason: string; }
export interface ResearchHistoryModel { nodes: ResearchHistoryNode[]; edges: ResearchHistoryEdge[]; issues: Array<{ key: string; message: string }>; }
const cache = new WeakMap<object, ResearchHistoryModel>();
function fingerprint(value: string): string { let hash = 2166136261; for (let index = 0; index < value.length; index++) { hash ^= value.charCodeAt(index); hash = Math.imul(hash, 16777619); } return (hash >>> 0).toString(16); }
export function researchRecordKey(record: ChangeSummary): string {
  return record.path + '#' + (record.blockId ?? (record.entryId ? 'id:' + record.entryId : 'legacy:' + fingerprint(JSON.stringify([record.recordGroup, record.heading, record.body])) + ':' + record.line));
}
function parentMatches(parent: ResearchParent, record: ChangeSummary): boolean {
  const target = normalizeLink(parent.path), path = record.path.replace(/\.md$/, '');
  return !!target && record.blockId === parent.blockId && (target.includes('/') ? target === path : target === path.split('/').at(-1));
}
export function buildResearchHistory(input: ProjectSnapshot | ChangeSummary[]): ResearchHistoryModel {
  const previous = cache.get(input); if (previous) return previous;
  const records = [...(Array.isArray(input) ? input : input.records)].sort((a, b) => ((a.date ?? '') + (a.time ?? '')).localeCompare((b.date ?? '') + (b.time ?? '')) || a.path.localeCompare(b.path) || (a.line ?? 0) - (b.line ?? 0));
  const counts = new Map<string, number>(); records.forEach(record => counts.set(researchRecordKey(record), (counts.get(researchRecordKey(record)) ?? 0) + 1));
  const issues: ResearchHistoryModel['issues'] = [];
  const nodes = records.map((record, index): ResearchHistoryNode => {
    const key = researchRecordKey(record), duplicate = counts.get(key)! > 1;
    const missing = [['claim', '待检验判断'], ['why', '为什么做'], ['method', '怎样验证'], ['interpretation', '如何理解'], ['next', '下一步']].filter(([field]) => !record.reasoning?.[field as keyof typeof record.reasoning]).map(([, label]) => label);
    const actual = duplicate ? key + '@' + index : key;
    if (duplicate) issues.push({ key: actual, message: '记录标识重复，请检查原文。' });
    if (record.reasoningIssue) issues.push({ key: actual, message: record.reasoningIssue });
    const consistent = !!record.entryId && !!record.blockId && (record.blockId.startsWith('wb-progress-') ? record.blockId === 'wb-progress-' + record.entryId : record.blockId === record.entryId);
    if (record.entryId && record.blockId && !consistent) issues.push({ key: actual, message: '记录标识与原文区块不一致，请检查原文。' });
    return { key: actual, record, lane: 0, missing, eligibleParent: consistent && !duplicate };
  });
  const lookup = new Map<string, ResearchHistoryNode[]>();
  for (const node of nodes) for (const source of [node.record.path.replace(/\.md$/, ''), node.record.path.split('/').at(-1)!.replace(/\.md$/, '')]) {
    const key = source + '#' + node.record.blockId, list = lookup.get(key) ?? []; if (!list.includes(node)) list.push(node); lookup.set(key, list);
  }
  const edges: ResearchHistoryEdge[] = []; const relationships = new Set<string>();
  for (const node of nodes) for (const parent of node.record.reasoning?.parents ?? []) {
    const matches = lookup.get(normalizeLink(parent.path) + '#' + parent.blockId) ?? [];
    if (matches.length !== 1 || !matches[0].eligibleParent) { issues.push({ key: node.key, message: matches.length > 1 ? '承接记录标识不明确。' : '承接记录未找到或已离开配置范围。' }); continue; }
    const relationship = JSON.stringify([matches[0].key, node.key]); if (relationships.has(relationship)) continue; relationships.add(relationship);
    edges.push({ from: matches[0].key, to: node.key, reason: node.record.reasoning?.linkReason || '承接理由待补' });
  }
  const children = new Map<string, string[]>(); for (const edge of edges) { const list = children.get(edge.from) ?? []; if (!list.includes(edge.to)) list.push(edge.to); children.set(edge.from, list); }
  const indegree = new Map(nodes.map(node => [node.key, 0])); const firstParent = new Map<string, string>();
  for (const edge of edges) { indegree.set(edge.to, indegree.get(edge.to)! + 1); if (!firstParent.has(edge.to)) firstParent.set(edge.to, edge.from); }
  const ready = nodes.filter(node => !indegree.get(node.key)).map(node => node.key); let visited = 0;
  for (let index = 0; index < ready.length; index++) { visited++; for (const child of children.get(ready[index]) ?? []) { indegree.set(child, indegree.get(child)! - 1); if (!indegree.get(child)) ready.push(child); } }
  if (visited !== nodes.length) issues.push({ key: '', message: '承接关系存在循环，请检查相关记录。' });
  const placed = new Map<string, ResearchHistoryNode>();
  for (const node of nodes) { const parent = firstParent.get(node.key); if (parent && placed.has(parent)) node.lane = (placed.get(parent)!.lane + (children.get(parent)?.indexOf(node.key) ?? 0)) % 3; placed.set(node.key, node); }
  const model = { nodes, edges, issues }; cache.set(input, model); return model;
}
export function researchHistoryPage(model: ResearchHistoryModel, page: number, size = 40) {
  const totalPages = Math.max(1, Math.ceil(model.nodes.length / size)), current = Math.max(0, Math.min(totalPages - 1, Math.floor(page)));
  const end = model.nodes.length - current * size, start = Math.max(0, end - size);
  return { nodes: model.nodes.slice(start, end), start, end, page: current, totalPages };
}
export function validateResearchParents(source: ChangeSummary | undefined, parents: ResearchParent[], records: ChangeSummary[]): void {
  const model = buildResearchHistory(records), sourceKey = source ? researchRecordKey(source) : undefined;
  const selected: string[] = [];
  for (const parent of parents) {
    const candidates = model.nodes.filter(node => parentMatches(parent, node.record));
    if (candidates.length !== 1 || !candidates[0].eligibleParent) throw new Error('承接记录已变化或缺少稳定标识，请重新选择。');
    if (candidates[0].key === sourceKey) throw new Error('记录不能承接自身。'); selected.push(candidates[0].key);
  }
  if (!sourceKey) return;
  const reachable = new Set<string>(), pending = [sourceKey];
  const children = new Map<string, string[]>(); for (const edge of model.edges) if (edge.to !== sourceKey) { const list = children.get(edge.from) ?? []; list.push(edge.to); children.set(edge.from, list); }
  for (let index = 0; index < pending.length; index++) for (const child of children.get(pending[index]) ?? []) if (!reachable.has(child)) { reachable.add(child); pending.push(child); }
  if (selected.some(key => reachable.has(key))) throw new Error('这个承接关系会形成循环，请选择更早的依据。');
}
