import { App, Modal } from 'obsidian';
export interface ResearchTextField { key: string; label: string; description: string; value?: string; }
export class ResearchTextModal extends Modal {
  private saving = false;
  constructor(app: App, private readonly title: string, private readonly fields: ResearchTextField[], private readonly submit: (value: Record<string, string>) => Promise<void>) { super(app); }
  close(): void { if (!this.saving) super.close(); }
  onOpen(): void {
    this.titleEl.setText(this.title); this.contentEl.addClass('rw-modal-form'); const inputs = new Map<string, HTMLTextAreaElement>();
    for (const field of this.fields) {
      const label = this.contentEl.createEl('label', { cls: 'rw-form-field' }); label.createSpan({ cls: 'rw-form-label', text: field.label }); label.createEl('small', { cls: 'rw-form-description', text: field.description });
      const input = label.createEl('textarea', { cls: 'rw-modal-textarea' }); input.name = field.key; input.value = field.value ?? ''; input.rows = 3; inputs.set(field.key, input);
    }
    const error = this.contentEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const actions = this.contentEl.createDiv({ cls: 'modal-button-container' }); actions.createEl('button', { text: '取消' }).onclick = () => this.close();
    const save = actions.createEl('button', { text: '保存', cls: 'mod-cta' }); save.dataset.action = 'save';
    save.onclick = async () => {
      if (this.saving) return; this.saving = true; error.setText('');
      const controls = Array.from(this.contentEl.querySelectorAll<HTMLButtonElement | HTMLTextAreaElement>('button,textarea')); controls.forEach(control => { control.disabled = true; });
      try { await this.submit(Object.fromEntries([...inputs].map(([key, input]) => [key, input.value.trim()]))); this.saving = false; this.close(); }
      catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { this.saving = false; controls.forEach(control => { control.disabled = false; }); }
    };
  }
  onClose(): void { this.contentEl.empty(); }
}
