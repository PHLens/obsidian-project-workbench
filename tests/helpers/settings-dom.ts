import { Modal, ItemView, TFile, Notice, Menu, ConfirmationModal, moment } from './obsidian-dom';
export { Modal, ItemView, TFile, Notice, Menu, ConfirmationModal, moment };
export class PluginSettingTab { containerEl = document.createElement('div'); }
export class Setting {
  private readonly element: HTMLElement;
  private name = '';
  constructor(container: HTMLElement) { this.element = container.createDiv({ cls: 'setting-item' }); }
  setName(value: string) { this.name = value; this.element.createDiv({ text: value }); return this; }
  setDesc(value: string) { this.element.createEl('small', { text: value }); return this; }
  setHeading() { return this; }
  addText(build: (text: unknown) => void) {
    const inputEl = this.element.createEl('input', { attr: { 'aria-label': this.name } });
    const component = { inputEl, setValue(value: string) { inputEl.value = value; return component; }, onChange(callback: (value: string) => void) { inputEl.oninput = () => callback(inputEl.value); return component; } };
    build(component); return this;
  }
  addDropdown() { return this; }
  addButton(build: (button: unknown) => void) {
    const buttonEl = this.element.createEl('button');
    const component = { buttonEl, setButtonText(value: string) { buttonEl.textContent = value; return component; }, setCta() { return component; }, setDisabled(value: boolean) { buttonEl.disabled = value; return component; }, onClick(callback: () => void) { buttonEl.onclick = callback; return component; } };
    build(component); return this;
  }
}
