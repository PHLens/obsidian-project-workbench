import { moment, type App } from 'obsidian';
import { isPathInDirectories } from '../model/data-scope';
import { validateCaptureDirectory } from '../model/capture-directories';
import { localDate, validateTemplatePath } from './template-renderer';
import { validateMarkdownPath } from './vault-writes';

export interface ProgressWriteSettings { recordDirectories: string[]; progressHeading?: string; }
export interface DailyNotePlan {
  path: string; directory: string; basename: string; date: string; time: string; sectionHeading: string;
  templatePath: string; recordDirectories: string[]; now: Date;
}
export function normalizeProgressHeading(value: unknown): string {
  return typeof value === 'string' && value.trim() && !/[\r\n#]/.test(value) ? value.trim() : 'Research';
}
export async function readDailyNoteConfiguration(app: App): Promise<{ folder?: string; format?: string; template?: string }> {
  const adapter = app.vault.adapter;
  if (!adapter || typeof adapter.exists !== 'function' || typeof adapter.read !== 'function') return {};
  const path = (app.vault.configDir || '.obsidian') + '/daily-notes.json';
  if (!await adapter.exists(path)) return {};
  let value: unknown;
  try { value = JSON.parse(await adapter.read(path)); } catch { throw new Error('无法读取 Daily Notes 配置，请检查日记设置后重试。'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Daily Notes 配置格式无效。');
  const data = value as Record<string, unknown>;
  return { folder: typeof data.folder === 'string' ? data.folder.trim() : undefined, format: typeof data.format === 'string' && data.format.trim() ? data.format : undefined, template: typeof data.template === 'string' ? data.template.trim() : undefined };
}
export function validateDailyNotePlan(plan: DailyNotePlan): void {
  validateCaptureDirectory(plan.directory); validateMarkdownPath(plan.path);
  if (plan.path !== plan.directory + '/' + plan.basename + '.md' || /[\\/\r\n]/.test(plan.basename)) throw new Error('日记目标路径无效。');
  if (!plan.recordDirectories.length || !isPathInDirectories(plan.path, plan.recordDirectories)) throw new Error('日记目录不在进展记录范围内，请在插件设置中配置对应的进展记录目录。');
  plan.recordDirectories.forEach(validateCaptureDirectory);
  if (!plan.sectionHeading.trim() || /[\r\n#]/.test(plan.sectionHeading)) throw new Error('研究记录标题必须是单行标题，不包含 #。');
  if (plan.templatePath) { validateTemplatePath(plan.templatePath); validateCaptureDirectory(plan.templatePath); }
}
export async function resolveDailyNotePlan(app: App, settings: ProgressWriteSettings, now = new Date()): Promise<DailyNotePlan> {
  if (!settings.recordDirectories.length) throw new Error('请先在插件设置中配置进展记录目录。');
  const configuration = await readDailyNoteConfiguration(app);
  const folder = configuration.folder ?? settings.recordDirectories[0];
  validateCaptureDirectory(folder);
  const filename = moment.utc(now).local().format(configuration.format ?? 'YYYY-MM-DD');
  const path = folder + '/' + filename + '.md'; const split = path.lastIndexOf('/');
  const templatePath = configuration.template ? configuration.template.endsWith('.md') ? configuration.template : configuration.template + '.md' : '';
  const plan: DailyNotePlan = { path, directory: path.slice(0, split), basename: path.slice(split + 1, -3), date: localDate(now), time: moment.utc(now).local().format('HH:mm'), sectionHeading: settings.progressHeading?.trim() || 'Research', templatePath, recordDirectories: [...settings.recordDirectories], now: new Date(now) };
  validateDailyNotePlan(plan); return plan;
}
export function dailyPlanKey(plan: DailyNotePlan): string { return JSON.stringify([plan.path, plan.templatePath, plan.sectionHeading]); }
