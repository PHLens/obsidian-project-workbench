import { createModalField, type ModalFieldKey } from './form-fields';

export function createEditableChoiceField(container: HTMLElement, key: ModalFieldKey, initial: string, choices: string[]) {
  const { field, input } = createModalField(container, { key, control: 'select' });
  const select = input as HTMLSelectElement;
  const values = [...new Set([...choices, initial].filter(Boolean))];
  select.createEl('option', { value: '', text: '未设置' });
  values.forEach(value => select.createEl('option', { value, text: value }));
  let customValue = '__custom__'; while (values.includes(customValue)) customValue += '_';
  select.createEl('option', { value: customValue, text: '自定义…' }); select.value = initial;
  const customField = field.createDiv(); customField.hidden = true;
  const label = '自定义' + select.getAttribute('aria-label');
  const customLabel = customField.createEl('label', { cls: 'rw-form-label', text: label });
  const custom = customField.createEl('input', { cls: 'rw-modal-control', type: 'text', attr: { 'aria-label': label, id: select.id + '-custom' } }); customLabel.htmlFor = custom.id;
  select.onchange = () => { customField.hidden = select.value !== customValue; if (!customField.hidden) custom.focus(); };
  return {
    controls: [select, custom],
    getValue: () => (select.value === customValue ? custom.value : select.value).trim(),
    focus: () => (select.value === customValue ? custom : select).focus(),
  };
}
