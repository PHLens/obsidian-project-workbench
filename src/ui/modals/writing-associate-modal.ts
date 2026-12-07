import type { App } from 'obsidian';
import { WritingFormModal } from './writing-form-modal';

export interface WritingAssociationCandidate {
  path: string;
  title: string;
  needsType: boolean;
  associated: boolean;
}

export class WritingAssociateModal extends WritingFormModal {
  constructor(app: App, private readonly candidates: WritingAssociationCandidate[], private readonly submit: (path: string) => Promise<void>) { super(app); }

  onOpen(): void {
    this.titleEl.setText('关联已有稿件');
    this.contentEl.addClass('rw-modal-form');
    this.contentEl.createEl('p', { text: '从写作目录选择笔记；保留正文和已有项目关联。未分类笔记会在确认时设为稿件。' });
    const search = this.field('搜索已有稿件').createEl('input', { cls: 'rw-modal-control', type: 'search', placeholder: '名称或路径', attr: { 'aria-label': '搜索已有稿件' } });
    const list = this.contentEl.createDiv({ cls: 'rw-association-results' });
    list.setAttribute('role', 'group'); list.setAttribute('aria-label', '已有稿件');
    const selection = this.contentEl.createEl('p', { cls: 'rw-form-description', attr: { role: 'status' } });
    let selected: WritingAssociationCandidate | undefined;
    const render = () => {
      list.empty();
      const query = search.value.trim().toLocaleLowerCase();
      const candidates = this.candidates.filter(item => `${item.title} ${item.path}`.toLocaleLowerCase().includes(query));
      for (const item of candidates.slice(0, 40)) {
        const row = list.createEl('label', { cls: 'rw-association-option' }); row.dataset.writingPath = item.path;
        const radio = row.createEl('input', { type: 'radio' }); radio.name = 'existing-writing'; radio.value = item.path;
        radio.checked = selected?.path === item.path; radio.disabled = item.associated;
        const body = row.createSpan(); body.createEl('strong', { text: item.title }); body.createEl('small', { text: item.path });
        body.createEl('small', { text: item.associated ? '已关联当前项目' : item.needsType ? '未分类笔记 · 确认后设为稿件' : '已有稿件' });
        radio.onchange = () => { selected = item; selection.setText(item.title + (item.needsType ? '：确认关联时将补上 type: writing，正文保留。' : '：添加到当前项目，保留已有项目关联。')); };
      }
      if (!candidates.length) list.createEl('p', { cls: 'rw-muted', text: this.candidates.length ? '没有匹配的稿件；尝试其他名称。' : '写作目录没有可选笔记。可先创建稿件，或在插件设置中调整写作目录。' });
      if (candidates.length > 40) list.createEl('small', { cls: 'rw-muted', text: '输入更多关键词缩小范围。' });
    };
    search.oninput = render; render();
    this.actions('关联稿件', async () => {
      if (!selected || selected.associated) throw new Error('请选择一篇尚未关联的笔记。');
      await this.submit(selected.path);
    });
  }
}
