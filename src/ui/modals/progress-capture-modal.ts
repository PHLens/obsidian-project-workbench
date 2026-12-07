import type { ResearchReasoning } from '../../model/research-reasoning';
import type { ChangeSummary } from '../../model/types';
import { createReasoningFields, type ReasoningFields } from '../components/research-reasoning-fields';
import { App, Modal } from 'obsidian';
import { createModalField } from './form-fields';
import { cleanOptionalProgressSections, insertOptionalProgressSection, type ProgressReference } from '../../model/progress-markdown';
import type { ProgressSaveResult } from '../progress-writes';

export interface ProgressFormInput { title: string; body: string; projectPath?: string; problemPath?: string; reasoning?: ResearchReasoning; inheritPlan?: boolean; }
export interface ProgressCandidates { projects: ProgressReference[]; problems: ProgressReference[]; }
export interface ProgressModalOptions {
  initial: ProgressFormInput; destination: () => string; candidates: () => ProgressCandidates;
  submit: (input: ProgressFormInput) => Promise<ProgressSaveResult>;
  loadParents?: (projectPath?: string, problemPath?: string) => Promise<ChangeSummary[]>;
  saved: (result: ProgressSaveResult) => void; cancelled: () => void;
}
export class ProgressCaptureModal extends Modal {
  private saving = false; private committed = false; private reasoning?: ReasoningFields;
  constructor(app: App, private readonly options: ProgressModalOptions) { super(app); }
  close(): void { if (!this.saving) super.close(); }
  focusBody(): void { this.contentEl.querySelector<HTMLTextAreaElement>('[name=body]')?.focus(); }
  onOpen(): void {
    this.contentEl.addClass('rw-modal-form', 'rw-progress-modal'); this.titleEl.setText('记录研究进展');
    const target = this.contentEl.createEl('p', { cls: 'rw-form-description rw-progress-destination' }); target.setAttribute('aria-live', 'polite'); target.setText(this.options.destination());
    const title = createModalField(this.contentEl, { key: 'progressTitle', control: 'input', value: this.options.initial.title }).input as HTMLInputElement; title.name = 'title';
    const body = createModalField(this.contentEl, { key: 'progressBody', control: 'textarea', value: this.options.initial.body, required: true }).input as HTMLTextAreaElement; body.name = 'body'; body.rows = 10;
    const extras = this.contentEl.createDiv({ cls: 'rw-editor-actions' });
    for (const label of ['Questions', 'Next Steps'] as const) {
      const add = extras.createEl('button', { text: '+ ' + label, type: 'button' });
      add.onclick = () => { const next = insertOptionalProgressSection(body.value, label); body.value = next.body; body.focus(); body.setSelectionRange(next.cursor, next.cursor); };
    }
    const project = createModalField(this.contentEl, { key: 'progressProject', control: 'select' }).input as HTMLSelectElement; project.name = 'project';
    const problem = createModalField(this.contentEl, { key: 'progressProblem', control: 'select' }).input as HTMLSelectElement; problem.name = 'problem';
    const populate = (select: HTMLSelectElement, choices: ProgressReference[], value: string, empty: string) => {
      select.empty(); select.createEl('option', { value: '', text: empty });
      choices.forEach(choice => select.createEl('option', { value: choice.path, text: choice.title }));
      if (value && !choices.some(choice => choice.path === value)) select.createEl('option', { value, text: value + '（当前不可用）' });
      select.value = value;
    };
    let initialized = false;
    const refresh = () => { const projectValue = initialized ? project.value : this.options.initial.projectPath || ''; const problemValue = initialized ? problem.value : this.options.initial.problemPath || ''; const choices = this.options.candidates(); populate(project, choices.projects, projectValue, '不关联项目'); populate(problem, choices.problems, problemValue, '不关联问题'); target.setText(this.options.destination()); initialized = true; };
    refresh();
    this.reasoning = createReasoningFields(this.contentEl, { initial: this.options.initial.reasoning, collapsed: true, inheritPlan: true, loadParents: () => this.options.loadParents?.(project.value || undefined, problem.value || undefined) ?? Promise.resolve([]) });
    project.onchange = problem.onchange = () => this.reasoning?.refreshParents();
    const error = this.contentEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const actions = this.contentEl.createDiv({ cls: 'modal-button-container' });
    const cancel = actions.createEl('button', { text: '取消', type: 'button' }); cancel.dataset.action = 'cancel'; cancel.onclick = () => this.close();
    const save = actions.createEl('button', { cls: 'mod-cta', text: '保存到日记', type: 'button' }); save.dataset.action = 'save';
    const submit = async () => {
      if (this.saving) return; error.setText('');
      const cleanedBody = cleanOptionalProgressSections(body.value);
      if (!cleanedBody.trim()) { error.setText('请填写进展正文。'); body.focus(); return; }
      this.saving = true;
      const controls = Array.from(this.contentEl.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>('input,textarea,select,button'));
      controls.forEach(control => { control.disabled = true; }); this.reasoning?.setDisabled(true);
      try {
        const result = await this.options.submit({ title: title.value.trim(), body: cleanedBody, projectPath: project.value || undefined, problemPath: problem.value || undefined, reasoning: this.reasoning?.getValue(), inheritPlan: this.reasoning?.inheritPlan() });
        this.committed = true; this.saving = false; this.close(); this.options.saved(result);
      } catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); refresh(); }
      finally { this.saving = false; controls.forEach(control => { control.disabled = false; }); this.reasoning?.setDisabled(false); }
    };
    save.onclick = () => void submit();
    this.contentEl.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) { event.preventDefault(); void submit(); } });
    body.focus();
  }
  onClose(): void { this.reasoning?.dispose(); this.contentEl.empty(); if (!this.committed) this.options.cancelled(); }
}
