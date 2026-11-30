import { App, Modal } from 'obsidian';
import { createModalField } from './form-fields';

export interface EditProblemResult { status: string; stage: string; researchRole: string; }

export class EditProblemModal extends Modal {
  private saving = false;
  close(): void { if (!this.saving) super.close(); }
  constructor(app: App, private readonly initial: EditProblemResult, private readonly submit: (result: EditProblemResult) => Promise<void>) { super(app); }
  onOpen(): void { this.contentEl.addClass('rw-modal-form');
    this.titleEl.setText('编辑研究问题');
    const status = createModalField(this.contentEl, { key: 'problemStatus', control: 'input', value: this.initial.status }).input as HTMLInputElement;
    const stage = createModalField(this.contentEl, { key: 'problemStage', control: 'input', value: this.initial.stage }).input as HTMLInputElement;
    const role = createModalField(this.contentEl, { key: 'researchRole', control: 'input', value: this.initial.researchRole }).input as HTMLInputElement;
    const error = this.contentEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const button = this.contentEl.createEl('button', { cls: 'mod-cta rw-modal-button', text: '保存问题属性' });
    button.onclick = async () => {
      if (this.saving) return;
      error.setText('');
      const result = { status: status.value.trim(), stage: stage.value.trim(), researchRole: role.value.trim() };
      for (const [key, control, label] of [['status', status, '问题状态'], ['stage', stage, '研究阶段'], ['researchRole', role, '资源角色']] as const) {
        if (result[key] !== this.initial[key].trim() && !result[key]) { error.setText(`${label}不能为空。`); control.focus(); return; }
      }
      this.saving = true;
      const controls = [status, stage, role, button]; controls.forEach(control => { control.disabled = true; });
      try { await this.submit(result); this.saving = false; this.close(); }
      catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { this.saving = false; controls.forEach(control => { control.disabled = false; }); }
    };
    status.focus();
  }
  onClose(): void { this.contentEl.empty(); }
}
