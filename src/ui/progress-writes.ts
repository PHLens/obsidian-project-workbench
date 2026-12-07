import { moment, type App, type TFile } from 'obsidian';
import { appendProgressRecord, type ProgressDraft, type ProgressEntry } from '../model/progress-markdown';
import { createConfiguredNote, templateUsesTemplater, validateTemplateFrontmatter } from './template-renderer';
import { validateDailyNotePlan, type DailyNotePlan } from './daily-note-config';

export interface ProgressSaveResult { path: string; entry: ProgressEntry; }
const writes = new WeakMap<App, Map<string, Promise<unknown>>>();

function renderDailyTemplate(raw: string, plan: DailyNotePlan): string {
  const content = raw.replace(/\{\{\s*(date|time|title)(?::([^}]+))?\s*\}\}/g, (_match, name: string, format: string | undefined) => name === 'title' ? plan.basename : moment.utc(plan.now).local().format(format?.trim() || (name === 'date' ? 'YYYY-MM-DD' : 'HH:mm')));
  if (/\{\{[\s\S]*?\}\}/.test(content)) throw new Error('日记模板包含未识别的变量，请使用日期、时间、标题变量或 Templater。');
  return content;
}
function unexpandedTemplate(raw: string): boolean {
  let fence = '';
  for (const line of raw.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) { if (!fence) fence = marker[1]; else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = ''; continue; }
    if (!fence && /<%/.test(line.replace(/`[^`]*`/g, ''))) return true;
  }
  return false;
}
async function ensureFolder(app: App, directory: string): Promise<void> {
  let path = '';
  for (const part of directory.split('/')) {
    path = path ? path + '/' + part : part;
    const existing = app.vault.getAbstractFileByPath(path);
    if (existing) { if (!('children' in existing)) throw new Error('日记目录被文件占用：' + path); continue; }
    try { await app.vault.createFolder(path); }
    catch (error) { const folder = app.vault.getAbstractFileByPath(path); if (!folder || !('children' in folder)) throw error; }
  }
}
async function save(app: App, plan: DailyNotePlan, draft: ProgressDraft, references: Array<{ path: string }>): Promise<ProgressSaveResult> {
  validateDailyNotePlan(plan);
  if (draft.date !== plan.date || draft.time !== plan.time) throw new Error('记录日期或时间与显示的目标不一致。');
  // Validate the draft before creating folders or running a template.
  appendProgressRecord('', draft, plan.sectionHeading, references);
  let file = app.vault.getFileByPath(plan.path), owned: TFile | undefined, initial = '', expandVariables = false;
  if (!file) {
    let rawTemplate = '';
    if (plan.templatePath) {
      const template = app.vault.getFileByPath(plan.templatePath);
      if (!template || template.extension !== 'md') throw new Error('找不到日记模板：' + plan.templatePath);
      rawTemplate = await app.vault.read(template);
    }
    const templater = plan.templatePath && templateUsesTemplater(rawTemplate);
    initial = templater ? '' : plan.templatePath ? renderDailyTemplate(rawTemplate, plan) : '# ' + plan.basename + '\n';
    if (!templater) validateTemplateFrontmatter(initial);
    await ensureFolder(app, plan.directory);
    if (templater) {
      const result = await createConfiguredNote(app, plan.templatePath, plan.directory, plan.basename, { title: plan.basename, date: plan.date, time: plan.time }, initial);
      file = app.vault.getFileByPath(result.path); if (!file) throw new Error('无法取得模板创建的日记。');
      initial = result.content; owned = file; expandVariables = true;
    } else {
      try { file = await app.vault.create(plan.path, initial); owned = file; }
      catch (error) { file = app.vault.getFileByPath(plan.path); if (!file) throw error; }
    }
  }
  try {
    let entry: ProgressEntry | undefined;
    await app.vault.process(file, raw => {
      if (unexpandedTemplate(raw)) throw new Error('日记模板尚未执行完成，请处理模板后重试；进展正文已保留。');
      const prepared = expandVariables ? renderDailyTemplate(raw, plan) : raw;
      validateTemplateFrontmatter(prepared);
      const result = appendProgressRecord(prepared, draft, plan.sectionHeading, references); entry = result.entry; return result.content;
    });
    if (!entry) throw new Error('未能定位保存的进展记录。');
    return { path: plan.path, entry: { ...entry, path: plan.path } };
  } catch (error) {
    if (owned && app.vault.getFileByPath(plan.path) === owned) {
      const current = await app.vault.read(owned).catch(() => undefined);
      if (current === initial && typeof app.vault.delete === 'function') await app.vault.delete(owned);
    }
    throw error;
  }
}
export function serializeProgressWrite<T>(app: App, path: string, operation: () => Promise<T>): Promise<T> {
  let queue = writes.get(app); if (!queue) { queue = new Map(); writes.set(app, queue); }
  const previous = queue.get(path) ?? Promise.resolve();
  const task = previous.catch(() => {}).then(operation); queue.set(path, task);
  const clear = () => { if (queue!.get(path) === task) queue!.delete(path); };
  void task.then(clear, clear); return task;
}
export function serializeResearchWrite<T>(app: App, operation: () => Promise<T>): Promise<T> {
  return serializeProgressWrite(app, 'research-relationships', operation);
}
export function saveProgressRecord(app: App, plan: DailyNotePlan, draft: ProgressDraft, references: Array<{ path: string }> = app.vault.getMarkdownFiles()): Promise<ProgressSaveResult> {
  return serializeProgressWrite(app, plan.path, () => save(app, plan, draft, references));
}
