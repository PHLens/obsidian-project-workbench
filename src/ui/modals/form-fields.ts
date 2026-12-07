export type ModalFieldKey =
  | 'progressTitle' | 'progressBody' | 'progressProject' | 'progressProblem'
  | 'problemStatus' | 'problemStage' | 'researchRole'
  | 'taskStatus' | 'taskPriority' | 'taskDue'
  | 'currentGate' | 'nextMilestone'
  | 'projectName' | 'projectGoal' | 'firstProblem'
  | 'problemTitle' | 'problemQuestion' | 'taskTitle'
  | 'pendingText' | 'pendingSource' | 'associateProblem' | 'captureTitle' | 'captureContent' | 'captureKind' | 'captureDirectory';

interface ModalFieldCopy { label: string; description: string; example?: string; }

export function getModalFieldAttributes(options: { key: ModalFieldKey; control: 'input' | 'textarea' | 'select'; required?: boolean }): { controlClass: string; required: boolean; type?: string; label: string } {
  return { controlClass: options.control === 'textarea' ? 'rw-modal-textarea' : 'rw-modal-control', required: options.required === true, type: options.control === 'input' ? 'text' : undefined, label: getModalFieldCopy(options.key).label };
}

const FIELD_COPY: Record<ModalFieldKey, ModalFieldCopy> = {
  progressTitle: { label: '进展标题（可选）', description: '简短概括这次记录；留空使用时间和正文预览。' },
  progressBody: { label: '进展正文', description: '记录完成的工作、结果、想法或下一步，支持 Markdown。' },
  progressProject: { label: '关联项目（可选）', description: '自动带入当前项目，也可以调整或清空。' },
  progressProblem: { label: '关联问题（可选）', description: '同一天同一问题的记录会归到同一个日记小节。' },
  captureTitle: { label: '资料标题', description: '写一个便于稍后找到的标题；可以先记录，再整理关联。' },
  captureKind: { label: '资料类型', description: '选择论文、想法或普通笔记。' },
  captureDirectory: { label: '保存目录', description: '相对 Vault 根目录；可选择该资料类型已配置的目录。' },
  captureContent: { label: '内容或简述', description: '可选：写下要点、想法或需要继续阅读的内容。' },
  problemStatus: { label: '问题状态', description: '说明这个研究问题当前处于什么生命周期状态；与研究阶段分别保存。', example: '示例：exploring、active、completed' },
  problemStage: { label: '研究阶段', description: '说明问题当前位于研究流程的哪个阶段。', example: '示例：inbox、analysis、evaluation' },
  researchRole: { label: '资源角色', description: '说明它在研究中的作用：主线、探索支线或暂存。', example: '示例：mainline、probe、parked' },
  taskStatus: { label: '任务状态', description: '说明任务是否仍待处理。', example: '示例：open、done、blocked' },
  taskPriority: { label: '优先级', description: '说明任务的紧急程度，便于安排下一步。', example: '示例：high、medium、low' },
  taskDue: { label: '截止日期', description: '填写任务预计完成日期；可留空。', example: '示例：2026-12-01' },
  currentGate: { label: '当前门槛', description: '填写判断项目能否进入下一阶段必须满足的条件。' },
  nextMilestone: { label: '下一里程碑', description: '填写项目下一步要完成的具体结果。' },
  projectName: { label: '项目名称', description: '给研究项目一个简短、可识别的名称。', example: '示例：性能评估项目' },
  projectGoal: { label: '项目总体目标', description: '说明项目最终要回答或交付什么。' },
  firstProblem: { label: '首个研究问题', description: '填写项目开始时最需要先解决的问题。' },
  problemTitle: { label: '问题标题', description: '用一句短标题概括研究问题。' },
  problemQuestion: { label: '要回答的研究问题', description: '写出这个问题希望通过研究回答的具体内容。' },
  taskTitle: { label: '任务标题', description: '用一句话描述要完成的动作或结果。' },
  pendingText: { label: '待讨论内容', description: '写下需要后续讨论、判断或处理的内容。' },
  pendingSource: { label: '来源', description: '可选：填写来源 URL、笔记路径或参考材料。' },
  associateProblem: { label: '选择研究问题', description: '选择要加入当前项目的问题。' },
};

let fieldId = 0;

export function getModalFieldCopy(key: ModalFieldKey): ModalFieldCopy { return FIELD_COPY[key]; }

export function createModalField(
  container: HTMLElement,
  options: {
    key: ModalFieldKey;
    control: 'input' | 'textarea' | 'select';
    type?: string;
    value?: string;
    placeholder?: string;
    required?: boolean;
  },
): { field: HTMLElement; input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement } {
  const copy = getModalFieldCopy(options.key);
  const field = container.createDiv({ cls: 'rw-form-field' });
  const id = `rw-field-${++fieldId}`;
  const label = field.createEl('label', { cls: 'rw-form-label', text: copy.label });
  label.htmlFor = id;
  if (options.required) label.createSpan({ cls: 'rw-form-required', text: '必填' });
  field.createEl('small', { cls: 'rw-form-description', text: copy.description });
  if (copy.example) field.createEl('small', { cls: 'rw-form-example', text: copy.example });
  const attributes = getModalFieldAttributes(options);
  const input = field.createEl(options.control, {
    cls: attributes.controlClass,
    type: options.control === 'input' ? options.type ?? 'text' : undefined,
    value: options.value,
    placeholder: options.placeholder,
  });
  input.id = id;
  input.setAttribute('aria-label', copy.label);
  if (options.required) input.required = true;
  return { field, input };
}
