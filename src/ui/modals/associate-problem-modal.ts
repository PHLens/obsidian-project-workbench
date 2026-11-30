import { App, Modal } from 'obsidian';
import { createModalField } from './form-fields';
import { MAX_PROJECT_FOCUS } from '../../model/project-focus';

export class AssociateProblemModal extends Modal {
  private saving = false;
  close(): void { if (!this.saving) super.close(); }
  constructor(app: App, private readonly problems: Array<{ path: string; title: string }>, private readonly submit: (path: string, focus: boolean) => Promise<void>) { super(app); }
  onOpen(): void { this.contentEl.addClass('rw-modal-form');
    this.titleEl.setText('关联已有研究问题');
    const select = createModalField(this.contentEl, { key: 'associateProblem', control: 'select', required: true }).input as HTMLSelectElement;
    for (const problem of this.problems) select.createEl('option', { value: problem.path, text: problem.title });
    const focusField = this.contentEl.createDiv({ cls: 'rw-form-field rw-form-checkbox-field' });
    const focus = focusField.createEl('input', { type: 'checkbox' });
    const label = focusField.createEl('label', { cls: 'rw-form-label', text: '同时设为本阶段焦点' }); label.prepend(focus);
    focusField.createEl('small', { cls: 'rw-form-description', text: `勾选后，这个问题会出现在当前阶段焦点区域；每个项目最多 ${MAX_PROJECT_FOCUS} 个。` });
    const error = this.contentEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const button = this.contentEl.createEl('button', { cls: 'mod-cta rw-modal-button', text: '关联到当前项目' });
    button.onclick = async () => {
      if (this.saving) return;
      error.setText('');
      if (!select.value) { error.setText('没有可关联的问题。'); return; }
      this.saving = true; const controls = [select, focus, button]; controls.forEach(control => { control.disabled = true; });
      try { await this.submit(select.value, focus.checked); this.saving = false; this.close(); }
      catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { this.saving = false; controls.forEach(control => { control.disabled = false; }); }
    };
  }
  onClose(): void { this.contentEl.empty(); }
}
