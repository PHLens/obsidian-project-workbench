import { scanMarkdownLines, nestMarkdownHeadings, normalizeMarkdownText as clean, ownedMarkdownBlock, readMarkdownFields } from './markdown-structure';

export const RESEARCH_DECISIONS = { uncertain: '尚待判断', continue: '继续验证', revise: '修正判断', pause: '暂时搁置', stop: '停止路线' } as const;
export type ResearchDecision = keyof typeof RESEARCH_DECISIONS;
export interface ResearchParent { path: string; entryId: string; blockId: string; title?: string; }
export interface ResearchReasoning {
  claim?: string; why?: string; method?: string; criteria?: string; interpretation?: string; next?: string;
  decision?: ResearchDecision; parents?: ResearchParent[]; linkReason?: string;
}
export interface ReasoningRevision { at: string; reasoning: ResearchReasoning; }
export const REASONING_FIELDS = [['claim', '待检验判断'], ['why', '为什么做'], ['method', '怎样验证'], ['criteria', '判断标准'], ['interpretation', '如何理解'], ['next', '下一步与理由'], ['linkReason', '承接理由']] as const;
export function normalizeReasoning(value: unknown): ResearchReasoning {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const result: ResearchReasoning = {};
  for (const [key] of REASONING_FIELDS) if (typeof source[key] === 'string' && source[key].trim()) result[key] = clean(source[key]);
  if (typeof source.decision === 'string' && source.decision in RESEARCH_DECISIONS && source.decision !== 'uncertain') result.decision = source.decision as ResearchDecision;
  if (Array.isArray(source.parents)) {
    const parents = source.parents.filter((parent): parent is ResearchParent => !!parent && typeof parent.path === 'string' && typeof parent.entryId === 'string' && typeof parent.blockId === 'string');
    if (parents.length) result.parents = [...new Map(parents.map(parent => [parent.path + '#' + parent.blockId, { path: parent.path, entryId: parent.entryId, blockId: parent.blockId, ...(parent.title ? { title: parent.title } : {}) }])).values()];
  }
  return result;
}
export function hasReasoning(value: ResearchReasoning | undefined): boolean { return Object.keys(normalizeReasoning(value)).length > 0; }
export function renderReasoning(value: ResearchReasoning, id: string): string {
  const data = normalizeReasoning(value); if (!hasReasoning(data)) return '';
  const sections: string[] = [];
  for (const [key, label] of REASONING_FIELDS) if (data[key]) sections.push('##### ' + label + '\n\n' + nestMarkdownHeadings(data[key]!, 6));
  if (data.decision) sections.push('##### 推进决定\n\n' + RESEARCH_DECISIONS[data.decision]);
  if (data.parents?.length) sections.push('##### 承接记录\n\n' + data.parents.map(parent => {
    if (!parent.path.endsWith('.md') || /[\r\n\[\]|#]/.test(parent.path) || !/^[A-Za-z0-9-]+$/.test(parent.blockId)) throw new Error('承接记录引用无效。');
    return '- [[' + parent.path.slice(0, -3) + '#^' + parent.blockId + '|' + (parent.title ?? parent.path).replace(/[\r\n\[\]|]/g, ' ') + ']]';
  }).join('\n'));
  return '<!-- workbench-reasoning:' + id + ' -->\n\n' + sections.join('\n\n') + '\n\n<!-- /workbench-reasoning:' + id + ' -->';
}
export function readReasoning(raw: string, id: string) {
  const block = ownedMarkdownBlock(raw, '<!-- workbench-reasoning:' + id + ' -->', '<!-- /workbench-reasoning:' + id + ' -->');
  if (!block) return undefined;
  const values = readMarkdownFields(block.body, 5, [...REASONING_FIELDS, ['decision', '推进决定'], ['parents', '承接记录']] as const);
  const result: ResearchReasoning = {};
  for (const [key] of REASONING_FIELDS) if (values[key]) result[key] = values[key];
  const decision = Object.entries(RESEARCH_DECISIONS).find(([key, label]) => values.decision === key || values.decision === label)?.[0];
  if (decision && decision !== 'uncertain') result.decision = decision as ResearchDecision;
  const parentText = scanMarkdownLines(values.parents ?? '', false).filter(row => row.plain).map(row => row.text).join('\n').replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/(`+)[\s\S]*?\1/g, '');
  const parents = [...parentText.matchAll(/\[\[([^\]\r\n]+)#\^([A-Za-z0-9-]+)(?:\|([^\]\r\n]+))?\]\]/g)].map(match => ({ path: match[1].endsWith('.md') ? match[1] : match[1] + '.md', entryId: match[2].startsWith('wb-progress-') ? match[2].slice(12) : match[2], blockId: match[2], title: match[3] }));
  if (parents.length) result.parents = parents;
  return { ...block, reasoning: normalizeReasoning(result) };
}
export function readReasoningRevisions(value: unknown): ReasoningRevision[] {
  return Array.isArray(value) ? value.filter(item => item && typeof item.at === 'string').map(item => ({ at: item.at, reasoning: normalizeReasoning(item.reasoning) })) : [];
}
