import { buildResearchHistory } from '../../model/research-history';
import { normalizeReasoning, REASONING_FIELDS, RESEARCH_DECISIONS, type ResearchReasoning, type ResearchParent, type ResearchDecision } from '../../model/research-reasoning';
import type { ChangeSummary } from '../../model/types';
export interface ReasoningFieldOptions { initial?: ResearchReasoning; loadParents: () => Promise<ChangeSummary[]>; collapsed?: boolean; inheritPlan?: boolean; }
export interface ReasoningFields { getValue(): ResearchReasoning; inheritPlan(): boolean; setDisabled(value: boolean): void; refreshParents(): void; dispose(): void; }
export function createReasoningFields(container: HTMLElement, options: ReasoningFieldOptions): ReasoningFields {
  const initial = normalizeReasoning(options.initial), selected = new Map<string, ResearchParent>((initial.parents ?? []).map(parent => [parent.path + '#' + parent.blockId, parent]));
  const wrapper = container.createEl('details', { cls: 'rw-reasoning-fields' }); wrapper.open = !options.collapsed; wrapper.createEl('summary', { text: '研究推理与承接（可选）' });
  wrapper.createEl('p', { cls: 'rw-form-description', text: '正文记录观察与结果；这里补充为何做、如何理解，以及下一步。留空也可快速记录。' });
  let inherit: HTMLInputElement | undefined;
  if (options.inheritPlan) { const label = wrapper.createEl('label', { cls: 'rw-form-field' }); inherit = label.createEl('input', { type: 'checkbox' }); inherit.checked = true; inherit.name = 'inheritPlan'; label.appendText(' 保存时附上所选问题的当前验证计划快照（单独填写的字段优先）'); }
  const descriptions = { claim: '本轮要检验什么判断？', why: '为什么做？它如何服务项目目标？', method: '怎么验证？用了哪些对照？', criteria: '不同结果分别意味着什么？', interpretation: '结果支持或改变了什么认识？还存在哪些解释？', next: '接下来做什么，为什么？', linkReason: '前面的哪些发现使你决定推进本轮？' };
  const fields = new Map<string, HTMLTextAreaElement>();
  for (const [key, label] of REASONING_FIELDS) {
    const group = wrapper.createEl('label', { cls: 'rw-form-field' }); group.createSpan({ cls: 'rw-form-label', text: label }); group.createEl('small', { cls: 'rw-form-description', text: descriptions[key] });
    const input = group.createEl('textarea', { cls: 'rw-modal-textarea' }); input.name = key; input.rows = 2; input.value = initial[key] ?? ''; fields.set(key, input);
  }
  const decisionLabel = wrapper.createEl('label', { cls: 'rw-form-field' }); decisionLabel.createSpan({ cls: 'rw-form-label', text: '推进决定' });
  const decision = decisionLabel.createEl('select', { cls: 'rw-modal-control' }); decision.name = 'decision';
  Object.entries(RESEARCH_DECISIONS).forEach(([value, text]) => decision.createEl('option', { value, text })); decision.value = initial.decision ?? 'uncertain';
  const parents = wrapper.createEl('details', { cls: 'rw-research-parents' }); parents.dataset.parents = ''; parents.createEl('summary', { text: '选择承接记录' });
  const list = parents.createDiv(); let disabled = false, disposed = false, generation = 0, loaded = false;
  const setDisabled = (value: boolean) => { disabled = value; wrapper.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select').forEach(control => { control.disabled = value; }); };
  const show = (records: ChangeSummary[]) => {
    list.empty(); const candidates = buildResearchHistory(records).nodes.filter(node => node.eligibleParent);
    const choices = new Map<string, { value: ResearchParent; text: string }>(candidates.map(node => { const record = node.record; const value = { path: record.path, entryId: record.entryId!, blockId: record.blockId!, title: record.title }; return [value.path + '#' + value.blockId, { value, text: (record.date ?? '') + ' ' + (record.time ?? '') + ' · ' + record.title }]; }));
    selected.forEach((value, key) => { if (!choices.has(key)) choices.set(key, { value, text: (value.title ?? value.path) + '（当前不可用，可移除）' }); });
    if (!choices.size) list.createEl('p', { cls: 'rw-muted', text: '没有可承接的稳定记录；旧记录可先在研究历程中补充推理。' });
    for (const [key, choice] of choices) {
      const label = list.createEl('label', { cls: 'rw-parent-option' }); const input = label.createEl('input', { type: 'checkbox' }); input.dataset.parentOption = ''; input.checked = selected.has(key); input.disabled = disabled;
      label.appendText(choice.text); input.onchange = () => { if (input.checked) selected.set(key, choice.value); else selected.delete(key); };
    }
  };
  const load = async () => {
    if (loaded || disposed || !parents.open) return; loaded = true; const version = ++generation; list.setText('正在加载承接记录…');
    try { const records = await options.loadParents(); if (!disposed && version === generation) show(records); }
    catch (error) { if (!disposed && version === generation) { loaded = false; list.setText('加载失败：' + String(error) + '。收起后可重试。'); } }
  };
  parents.ontoggle = () => void load();
  return {
    getValue: () => normalizeReasoning({ ...Object.fromEntries([...fields].map(([key, input]) => [key, input.value])), decision: decision.value as ResearchDecision, parents: [...selected.values()] }),
    inheritPlan: () => inherit?.checked === true, setDisabled,
    refreshParents: () => { generation++; loaded = false; if (parents.open) void load(); },
    dispose: () => { disposed = true; generation++; parents.ontoggle = null; },
  };
}
