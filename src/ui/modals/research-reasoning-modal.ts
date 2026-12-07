import { App, Modal } from 'obsidian';
import type { ResearchReasoning } from '../../model/research-reasoning';
import type { ChangeSummary } from '../../model/types';
import { createReasoningFields, type ReasoningFields } from '../components/research-reasoning-fields';
export class ResearchReasoningModal extends Modal {
  private saving = false; private fields?: ReasoningFields;
  constructor(app: App, private readonly record: ChangeSummary, private readonly loadParents: () => Promise<ChangeSummary[]>, private readonly submit: (reasoning: ResearchReasoning) => Promise<void>) { super(app); }
  close(): void { if (!this.saving) super.close(); }
  onOpen(): void {
    this.titleEl.setText('补充研究推理'); this.contentEl.addClass('rw-modal-form');
    this.contentEl.createEl('p', { cls: 'rw-form-description', text: '原始观察与结果（只读） · ' + (this.record.date ?? '') + ' ' + (this.record.time ?? '') });
    this.contentEl.createEl('pre', { cls: 'rw-research-observation', text: this.record.body ?? this.record.title });
    this.fields = createReasoningFields(this.contentEl, { initial: this.record.reasoning, loadParents: this.loadParents });
    const error = this.contentEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const actions = this.contentEl.createDiv({ cls: 'modal-button-container' }); const cancel = actions.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = actions.createEl('button', { text: '保存推理补充', cls: 'mod-cta' }); save.dataset.action = 'save';
    save.onclick = async () => {
      if (this.saving) return; this.saving = true; error.setText(''); this.fields!.setDisabled(true); save.disabled = cancel.disabled = true;
      try { await this.submit(this.fields!.getValue()); this.saving = false; this.close(); }
      catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { this.saving = false; this.fields?.setDisabled(false); save.disabled = cancel.disabled = false; }
    };
  }
  onClose(): void { this.fields?.dispose(); this.contentEl.empty(); }
}
