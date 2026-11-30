import { scanMarkdownLines, markdownHeading, markdownHeadingText, nestMarkdownHeadings, ownedMarkdownBlock, readMarkdownFields } from './markdown-structure';
export interface ValidationPlan { claim?: string; why?: string; method?: string; criteria?: string; }
export const VALIDATION_FIELDS = [['claim', '待检验判断'], ['why', '为什么做'], ['method', '怎样验证'], ['criteria', '判断标准']] as const;
const start = '<!-- workbench-validation-plan -->', end = '<!-- /workbench-validation-plan -->';
export function readValidationPlan(raw: string): ValidationPlan {
  try { const block = ownedMarkdownBlock(raw, start, end, true); return block ? readMarkdownFields(block.body, 3, VALIDATION_FIELDS) : {}; } catch { return {}; }
}
export function writeValidationPlan(raw: string, plan: ValidationPlan): string {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const text = [start, '', ...VALIDATION_FIELDS.flatMap(([key, label]) => plan[key]?.trim() ? ['### ' + label, '', nestMarkdownHeadings(plan[key]!, 4), ''] : []), end, ''].join('\n').replace(/\r?\n/g, eol);
  const block = ownedMarkdownBlock(raw, start, end, true);
  if (block) return raw.slice(0, block.start) + text + raw.slice(block.end);
  const rows = scanMarkdownLines(raw), section = rows.findIndex(row => { const match = markdownHeading(row); return match?.[1].length === 2 && ['Validation Plan', '验证计划'].includes(markdownHeadingText(match)); });
  let offset = raw.length, heading = '## Validation Plan' + eol + eol;
  if (section >= 0) { heading = ''; offset = rows.slice(section + 1).find(row => { const match = markdownHeading(row); return match && match[1].length <= 2; })?.start ?? raw.length; }
  else offset = rows.find(row => { const match = markdownHeading(row); return match?.[1].length === 2 && ['Next Step', 'Next Steps', '下一步', 'Records', 'Reference'].includes(markdownHeadingText(match)); })?.start ?? raw.length;
  if (rows.filter(row => row.end <= offset).at(-1)?.openAfter) throw new Error('原文存在未闭合的代码块或注释。');
  const before = raw.slice(0, offset); return before + (before.endsWith(eol + eol) ? '' : eol + eol) + heading + text + eol + raw.slice(offset);
}
