import { App, Modal } from 'obsidian';
import type { InputKind } from '../../model/inbox';
import type { InboxCaptureInput } from '../inbox-writes';
import { createAssociationPicker, type AssociationCandidate } from '../components/association-picker';
import { createModalField } from './form-fields';
import { CAPTURE_KINDS, type CaptureDirectories } from '../../model/capture-directories';
export interface CaptureContext { projectPath?: string; problemPath?: string; }
export interface CaptureCandidates { projects: AssociationCandidate[]; problems: AssociationCandidate[]; notes: AssociationCandidate[]; }
export interface InboxCaptureOptions { mode: 'new' | 'reference'; kind?: InputKind; context?: CaptureContext; candidates: CaptureCandidates; directories: () => CaptureDirectories; submit: (input: InboxCaptureInput) => Promise<void>; }
export class InboxCaptureModal extends Modal {
  private saving = false;
  close(): void { if (!this.saving) super.close(); }
  constructor(app: App, private readonly options: InboxCaptureOptions) { super(app); }
  onOpen(): void { this.contentEl.addClass('rw-modal-form');
    this.contentEl.addClass('rw-capture-modal');
    this.titleEl.setText(this.options.mode === 'reference' ? '引用已有笔记' : '新增资料');
    const form = this.contentEl;
    const title = createModalField(form, { key: 'captureTitle', control: 'input', required: true }).input as HTMLInputElement; title.name = 'title';
    const kind = createModalField(form, { key: 'captureKind', control: 'select' }).input as HTMLSelectElement;
    for (const [value, label] of [['idea', '想法'], ['paper', '论文'], ['note', '笔记']]) kind.createEl('option', { value, text: label });
    const preferred = this.options.kind ?? (this.options.mode === 'reference' ? 'note' : 'idea');
    const configured = this.options.directories();
    kind.value = configured[preferred].length ? preferred : CAPTURE_KINDS.find(value => configured[value].length) ?? preferred; kind.name = 'kind';
    const directory = createModalField(form, { key: 'captureDirectory', control: 'select', required: true }).input as HTMLSelectElement; directory.name = 'directory';
    const directoryHint = directory.parentElement!.createEl('small', { cls: 'rw-form-description rw-capture-destination' }); directoryHint.setAttribute('aria-live', 'polite');
    const directoryMessage = directory.parentElement!.createDiv({ cls: 'rw-form-error' }); directoryMessage.setAttribute('aria-live', 'polite');
    const showDirectory = () => { directoryHint.setText(directory.value ? `保存到：${directory.value}` : ''); };
    const updateDirectories = (requireReselection = false) => {
      const previous = directory.value;
      const choices = this.options.directories()[kind.value as InputKind] ?? [];
      directory.empty(); directoryMessage.setText('');
      if (!choices.length) {
        directory.createEl('option', { value: '', text: '尚未配置保存目录' });
        directoryMessage.setText('请在插件设置中配置该类型的保存目录或资料默认目录。');
      } else {
        if (requireReselection && !choices.includes(previous)) directory.createEl('option', { value: '', text: '目录已变更，请重新选择' });
        choices.forEach(value => directory.createEl('option', { value, text: value }));
      }
      directory.value = choices.includes(previous) ? previous : requireReselection ? '' : choices[0] ?? '';
      directory.disabled = !choices.length; showDirectory();
    };
    kind.onchange = () => updateDirectories(); directory.onchange = showDirectory; updateDirectories();
    let selectedNote: AssociationCandidate | undefined;
    if (this.options.mode === 'reference') {
      const group = form.createDiv({ cls: 'rw-form-field' }); group.createEl('label', { cls: 'rw-form-label', text: '选择原笔记' });
      const search = group.createEl('input', { cls: 'rw-modal-control rw-note-search', type: 'search', placeholder: '搜索笔记标题或路径' }); search.setAttribute('aria-label', '搜索已有笔记');
      const selected = group.createDiv({ cls: 'rw-reference-selection' });
      const list = group.createDiv({ cls: 'rw-association-results' });
      const render = () => {
        list.empty(); const query = search.value.trim().toLocaleLowerCase();
        const choices = this.options.candidates.notes.filter((item) => `${item.title} ${item.path}`.toLocaleLowerCase().includes(query));
        for (const note of choices.slice(0, 20)) {
          const button = list.createEl('button', { cls: 'rw-note-result', text: `${note.title} · ${note.path}` });
          button.type = 'button'; button.onclick = () => { if (!title.value || title.value === selectedNote?.title) title.value = note.title; selectedNote = note; selected.setText(`已选择：${note.path}`); };
        }
        if (!choices.length) list.createEl('small', { text: '没有匹配的笔记。' });
      };
      search.oninput = render; render();
    }
    const content = createModalField(form, { key: 'captureContent', control: 'textarea' }).input as HTMLTextAreaElement; content.name = 'content';
    const source = this.options.mode === 'new' ? createModalField(form, { key: 'pendingSource', control: 'input' }).input as HTMLInputElement : undefined;
    if (source) source.name = 'source';
    const projects = createAssociationPicker(form, { label: '关联项目（可选）', candidates: this.options.candidates.projects, selected: this.options.context?.projectPath ? [`[[${this.options.context.projectPath}]]`] : [] });
    const problems = createAssociationPicker(form, { label: '关联研究问题（可选）', candidates: this.options.candidates.problems, selected: this.options.context?.problemPath ? [`[[${this.options.context.problemPath}]]`] : [] });
    const error = form.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const actions = form.createDiv({ cls: 'modal-button-container' }); const cancel = actions.createEl('button', { text: '取消' }); cancel.onclick = () => this.close();
    const save = actions.createEl('button', { cls: 'mod-cta', text: '加入收件箱' }); save.dataset.action = 'save';
    const submit = async () => {
      if (this.saving) return;
      error.setText('');
      if (!title.value.trim()) { error.setText('请输入资料标题。'); title.focus(); return; }
      if (this.options.mode === 'reference' && !selectedNote) { error.setText('请选择要引用的原笔记。'); return; }
      if (!CAPTURE_KINDS.includes(kind.value as InputKind)) { error.setText('请选择有效的资料类型。'); return; }
      if (!directory.value || !this.options.directories()[kind.value as InputKind].includes(directory.value)) { updateDirectories(true); error.setText('请选择该类型当前已配置的保存目录。'); directory.focus(); return; }
      this.saving = true;
      const controls = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>('input,textarea,select,button'));
      const disabled = controls.map((control) => control.disabled);
      controls.forEach((control) => { control.disabled = true; });
      try {
        await this.options.submit({ title: title.value.trim(), kind: kind.value as InputKind, directory: directory.value, content: content.value.trim(), sourceValue: selectedNote ? `[[${selectedNote.path}]]` : source?.value.trim() ?? '', projects: projects.getValue(), problems: problems.getValue() });
        this.saving = false; this.close();
      } catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { this.saving = false; controls.forEach((control, index) => { control.disabled = disabled[index]; }); updateDirectories(true); }
    };
    save.onclick = () => void submit();
    form.addEventListener('keydown', (event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) { event.preventDefault(); void submit(); } });
    title.focus();
  }
  onClose(): void { this.contentEl.empty(); }
}
