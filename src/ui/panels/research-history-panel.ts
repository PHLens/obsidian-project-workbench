import type { ChangeSummary, ProjectSnapshot } from '../../model/types';
import { buildResearchHistory, researchHistoryPage, type ResearchHistoryNode } from '../../model/research-history';
import { REASONING_FIELDS, RESEARCH_DECISIONS } from '../../model/research-reasoning';
import { renderResearchGraph } from '../components/research-graph';
import type { ResearchHistoryState } from '../../model/view-state';
export type { ResearchHistoryState } from '../../model/view-state';
export interface ResearchHistoryActions {
  openRecord?: (record: ChangeSummary) => void; supplementRecord?: (record: ChangeSummary) => void; continueRecord?: (record: ChangeSummary) => void;
  editResearchAnchor?: () => void; editValidationPlan?: (path: string) => void; recordProgress?: () => void; openTask?: (path: string) => void;
  setHistoryState?: (state: ResearchHistoryState) => void;
}
export function renderResearchHistoryPanel(container: HTMLElement, snapshot: ProjectSnapshot, state: ResearchHistoryState, actions: ResearchHistoryActions): () => void {
  const panel = container.createDiv({ cls: 'rw-panel rw-history-panel' }); let graph: ReturnType<typeof renderResearchGraph> | undefined;
  const update = (patch: ResearchHistoryState) => { Object.assign(state, patch); actions.setHistoryState?.({ ...state }); };
  const model = buildResearchHistory(snapshot), byKey = new Map(model.nodes.map(node => [node.key, node]));
  const field = (parent: HTMLElement, label: string, value?: string) => { const section = parent.createEl('section', { cls: 'rw-history-field' }); section.createEl('h4', { text: label }); section.createEl('p', { cls: value ? '' : 'rw-muted', text: value || '待补充' }); };
  const draw = () => {
    const active = panel.ownerDocument.activeElement as HTMLElement | null;
    const focused = active && panel.contains(active) ? active.dataset.historyControl : undefined;
    const restoreFocus = () => {
      if (!focused) return;
      const control = panel.querySelector<HTMLButtonElement | HTMLSelectElement>('[data-history-control="' + focused + '"]');
      if (control && !control.disabled) control.focus({ preventScroll: true });
      else panel.querySelector<HTMLButtonElement>('[data-record-key][aria-pressed=true]')?.focus({ preventScroll: true });
    };
    graph?.dispose(); panel.empty();
    const head = panel.createDiv({ cls: 'rw-section-head' }); head.createEl('h2', { text: '研究历程' });
    head.createEl('button', { cls: 'rw-button rw-primary', text: '＋ 记录进展' }).onclick = () => actions.recordProgress?.();
    const anchor = panel.createDiv({ cls: 'rw-history-anchor' }); field(anchor, '当前核心研究问题', snapshot.project.researchQuestion); field(anchor, '暂定论文贡献', snapshot.project.paperClaim);
    if (snapshot.project.goal) field(anchor, '项目目标', snapshot.project.goal);
    anchor.createEl('button', { cls: 'rw-link-button', text: '编辑研究方向' }).onclick = () => actions.editResearchAnchor?.();
    panel.createEl('p', { cls: 'rw-panel-lead', text: '每个节点是一轮研究记录；箭头只表示明确记录的承接关系。按日期排列不代表因果。' });
    const tools = panel.createDiv({ cls: 'rw-history-tools' }); const filterLabel = tools.createEl('label', { text: '问题 ' }); const filter = filterLabel.createEl('select'); filter.setAttribute('aria-label', '按问题查看历程'); filter.dataset.historyControl = 'problem-filter';
    filter.createEl('option', { value: '', text: '全部问题' }); snapshot.problems.forEach(problem => filter.createEl('option', { value: problem.path, text: problem.title })); filter.value = state.problemPath ?? '';
    filter.onchange = () => { update({ problemPath: filter.value, page: 0, selectedKey: undefined }); draw(); };
    if (state.problemPath) tools.createEl('button', { cls: 'rw-button', text: '编辑验证计划' }).onclick = () => actions.editValidationPlan?.(state.problemPath!);
    for (const [mode, label] of [['graph', '图谱'], ['list', '列表']] as const) { const button = tools.createEl('button', { cls: 'rw-button', text: label }); button.dataset.historyControl = 'mode-' + mode; button.setAttribute('aria-pressed', String((state.mode ?? 'graph') === mode)); button.onclick = () => { update({ mode }); draw(); }; }
    for (const [text, change] of [['缩小', -0.1], ['放大', 0.1]] as const) { const button = tools.createEl('button', { cls: 'rw-button', text }); button.dataset.historyControl = change < 0 ? 'zoom-out' : 'zoom-in'; button.onclick = () => { update({ zoom: Math.round(Math.max(0.8, Math.min(1.5, (state.zoom ?? 1) + change)) * 10) / 10 }); draw(); }; }
    tools.createSpan({ cls: 'rw-muted', text: Math.round((state.zoom ?? 1) * 100) + '%' });
    const filtered = state.problemPath ? { ...model, nodes: model.nodes.filter(node => node.record.problemPaths?.includes(state.problemPath!)) } : model;
    const page = researchHistoryPage(filtered, state.page ?? 0); update({ page: page.page });
    const paging = panel.createDiv({ cls: 'rw-history-tools' }); paging.createSpan({ cls: 'rw-muted', text: `${filtered.nodes.length} 轮 · 第 ${page.page + 1} / ${page.totalPages} 页 · 每页最多 40 轮` });
    for (const [text, value, disabled] of [['较新记录', page.page - 1, page.page === 0], ['较早记录', page.page + 1, page.page === page.totalPages - 1]] as const) { const button = paging.createEl('button', { cls: 'rw-button', text }); button.dataset.historyControl = text === '较新记录' ? 'newer-page' : 'older-page'; button.disabled = disabled; button.onclick = () => { update({ page: value, selectedKey: undefined }); draw(); }; }
    if (!page.nodes.length) { panel.createEl('p', { cls: 'rw-muted', text: '尚无关联记录。记录进展后可在这里串联研究判断与证据。' }); restoreFocus(); return; }
    const selected = page.nodes.find(node => node.key === state.selectedKey) ?? page.nodes.at(-1)!; update({ selectedKey: selected.key });
    if (model.issues.length) { const issues = panel.createEl('details', { cls: 'rw-history-issues' }); issues.createEl('summary', { text: `${model.issues.length} 项原文关系需要检查` }); model.issues.forEach(issue => issues.createEl('p', { text: issue.message })); }
    const layout = panel.createDiv({ cls: 'rw-history-layout' }); const graphArea = layout.createDiv({ cls: 'rw-history-graph-area' }); const detail = layout.createDiv({ cls: 'rw-history-details' }); detail.setAttribute('aria-live', 'polite');
    const navigateParent = (node: ResearchHistoryNode) => {
      const index = model.nodes.findIndex(candidate => candidate.key === node.key); update({ problemPath: '', selectedKey: node.key, page: Math.floor((model.nodes.length - 1 - index) / 40) }); draw();
    };
    const show = (node: ResearchHistoryNode) => {
      update({ selectedKey: node.key }); graph?.select(node.key); detail.empty(); const record = node.record;
      detail.createEl('h3', { text: record.title }); detail.createEl('small', { cls: 'rw-muted', text: [record.date, record.time, RESEARCH_DECISIONS[record.reasoning?.decision ?? 'uncertain']].filter(Boolean).join(' · ') });
      if (record.reasoningUpdatedAt) detail.createEl('p', { cls: 'rw-muted', text: '事后补充于 ' + record.reasoningUpdatedAt });
      else if (record.reasoningOrigin === 'capture') detail.createEl('p', { cls: 'rw-muted', text: '记录时保存的研究背景' + (record.planSource ? ' · 验证计划快照：' + record.planSource : '') });
      field(detail, '待检验判断', record.reasoning?.claim); field(detail, '为什么做', record.reasoning?.why); field(detail, '怎样验证', record.reasoning?.method); field(detail, '观察与结果', record.body); field(detail, '如何理解', record.reasoning?.interpretation); field(detail, '下一步与理由', record.reasoning?.next); field(detail, '判断标准', record.reasoning?.criteria);
      if (record.reasoning?.parents?.length) {
        const parents = detail.createEl('section', { cls: 'rw-history-field' }); parents.createEl('h4', { text: '承接依据' });
        for (const parent of record.reasoning.parents) {
          const edge = model.edges.find(edge => edge.to === node.key && byKey.get(edge.from)?.record.blockId === parent.blockId && (parent.path.includes('/') ? byKey.get(edge.from)?.record.path.replace(/\.md$/, '') === parent.path.replace(/\.md$/, '') : byKey.get(edge.from)?.record.path.split('/').at(-1)?.replace(/\.md$/, '') === parent.path.replace(/\.md$/, '')));
          const target = edge && byKey.get(edge.from); const button = parents.createEl('button', { cls: 'rw-link-button', text: parent.title ?? target?.record.title ?? parent.path });
          button.onclick = () => { if (target) navigateParent(target); }; button.disabled = !target;
        }
        field(parents, '承接理由', record.reasoning.linkReason);
      }
      if (record.reasoningRevisions?.length) {
        const revisions = detail.createEl('details'); revisions.createEl('summary', { text: '推理补充历史 · ' + record.reasoningRevisions.length });
        for (const revision of record.reasoningRevisions) { const item = revisions.createEl('article', { cls: 'rw-history-revision' }); item.createEl('strong', { text: revision.at }); for (const [key, label] of REASONING_FIELDS) if (revision.reasoning[key]) field(item, label, revision.reasoning[key]); if (revision.reasoning.decision) field(item, '推进决定', RESEARCH_DECISIONS[revision.reasoning.decision]); }
      }
      const controls = detail.createDiv({ cls: 'rw-history-tools' }); controls.createEl('button', { cls: 'rw-button', text: '原文 / 修改' }).onclick = () => actions.openRecord?.(record);
      controls.createEl('button', { cls: 'rw-button', text: '补充推理' }).onclick = () => actions.supplementRecord?.(record);
      const next = controls.createEl('button', { cls: 'rw-button rw-primary', text: '从这里继续' }); next.disabled = !node.eligibleParent; next.onclick = () => actions.continueRecord?.(record);
      if (!node.eligibleParent) detail.createEl('p', { cls: 'rw-muted', text: '请先补充推理，为旧记录建立稳定标识。' });
      for (const path of record.problemPaths ?? []) { const problem = snapshot.problems.find(problem => problem.path === path); const row = detail.createDiv({ cls: 'rw-history-tools' }); row.createEl('button', { cls: 'rw-link-button', text: problem?.title ?? path }).onclick = () => actions.openTask?.(path); row.createEl('button', { cls: 'rw-link-button', text: '验证计划' }).onclick = () => actions.editValidationPlan?.(path); }
    };
    graph = renderResearchGraph(graphArea, model, page.nodes, selected.key, state.zoom ?? 1, state.mode ?? 'graph', key => { const node = byKey.get(key); if (node) show(node); }); show(selected); restoreFocus();
  };
  draw(); return () => { graph?.dispose(); };
}
