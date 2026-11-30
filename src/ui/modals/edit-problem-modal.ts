import { App, Modal } from 'obsidian';
import { createModalField } from './form-fields';
import { createEditableChoiceField } from './editable-choice-field';
import { getPropertySuggestions } from '../property-model';

export interface EditProblemResult { status: string; stage: string; researchRole: string; }

export class EditProblemModal extends Modal {
  private saving = false;
  close(): void { if (!this.saving) super.close(); }
  constructor(app: App, private readonly initial: EditProblemResult, private readonly submit: (result: EditProblemResult) => Promise<void>, private readonly choices: { status?: string[]; stage?: string[] } = {}) { super(app); }
  onOpen(): void { this.contentEl.addClass('rw-modal-form');
    this.titleEl.setText('编辑研究问题');
    const status = createEditableChoiceField(this.contentEl, 'problemStatus', this.initial.status, this.choices.status ?? getPropertySuggestions([], 'problem', 'status'));
    const stage = createEditableChoiceField(this.contentEl, 'problemStage', this.initial.stage, this.choices.stage ?? getPropertySuggestions([], 'problem', 'stage'));
    const role = createModalField(this.contentEl, { key: 'researchRole', control: 'input', value: this.initial.researchRole }).input as HTMLInputElement;
    const error = this.contentEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const button = this.contentEl.createEl('button', { cls: 'mod-cta rw-modal-button', text: '保存问题属性' });
    button.onclick = async () => {
      if (this.saving) return;
      error.setText('');
      const result = { status: status.getValue(), stage: stage.getValue(), researchRole: role.value.trim() };
      for (const [key, control, label] of [['status', status, '问题状态'], ['stage', stage, '研究阶段'], ['researchRole', role, '资源角色']] as const) {
        if (result[key] !== this.initial[key].trim() && !result[key]) { error.setText(`${label}不能为空。`); control.focus(); return; }
      }
      this.saving = true;
      const controls = [...status.controls, ...stage.controls, role, button]; controls.forEach(control => { control.disabled = true; });
      try { await this.submit(result); this.saving = false; this.close(); }
      catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { this.saving = false; controls.forEach(control => { control.disabled = false; }); }
    };
    status.focus();
  }
  onClose(): void { this.contentEl.empty(); }
}
