import type { ChangeSummary, ProjectSnapshot } from '../../model/types';
export function renderRecordsPanel(container: HTMLElement, snapshot: ProjectSnapshot, open: (record: ChangeSummary) => void, recordProgress?: () => void): HTMLElement {
  const panel = container.createDiv({ cls: 'rw-panel rw-records-panel' });
  const head = panel.createDiv({ cls: 'rw-section-head' }); head.createEl('h2', { text: '进展记录' });
  if (recordProgress) head.createEl('button', { cls: 'rw-button rw-primary', text: '＋ 记录进展', type: 'button' }).onclick = recordProgress;
  panel.createEl('p', { cls: 'rw-panel-lead', text: '汇总日记中与当前项目或问题关联的研究进展。' });
  for (const record of snapshot.records) {
    const item = panel.createEl('article', { cls: 'rw-progress-entry' });
    item.createEl('small', { cls: 'rw-muted', text: [record.date ?? '日期待确认', record.time].filter(Boolean).join(' · ') });
    item.createEl('h3', { text: record.title });
    if (record.body) {
      const preview = record.body.replace(/!?\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2').trim();
      item.createEl('p', { cls: 'rw-progress-preview', text: preview.length > 260 ? preview.slice(0, 260) + '…' : preview });
    }
    const source = item.createEl('button', { cls: 'rw-link-button', text: '原文 / 修改', type: 'button' }); source.dataset.action = 'open-record'; source.onclick = () => open(record);
  }
  if (!snapshot.records.length) panel.createEl('p', { cls: 'rw-muted', text: '还没有关联的研究进展。' });
  return panel;
}
