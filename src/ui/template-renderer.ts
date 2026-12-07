import { parse } from 'yaml';
import type { App, TFile } from 'obsidian';

export type TemplateType = 'project' | 'problem' | 'task' | 'paper' | 'idea' | 'note';
export type TemplatePaths = Record<TemplateType, string>;
export const DEFAULT_TEMPLATE_PATHS: TemplatePaths = { project: '', problem: '', task: '', paper: '', idea: '', note: '' };
export function localDate(date = new Date()): string { const pad = (value: number) => String(value).padStart(2, '0'); return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()); }
export function templateUsesTemplater(raw: string): boolean { return /<%[\s\S]*?%>/.test(raw); }
export function templateBody(raw: string): string {
  const header = raw.match(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/);
  return header ? raw.slice(header[0].length) : raw;
}

export function normalizeTemplatePaths(value: unknown): TemplatePaths {
  const source = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const result = { ...DEFAULT_TEMPLATE_PATHS };
  for (const key of Object.keys(result) as TemplateType[]) {
    const candidate = source[key];
    if (typeof candidate !== 'string' || !candidate.trim()) continue;
    try { validateTemplatePath(candidate.trim()); result[key] = candidate.trim(); } catch { /* Invalid saved paths fall back to built-ins. */ }
  }
  return result;
}

export function validateTemplatePath(path: string): void {
  const normalized = path.trim();
  if (!normalized || normalized.startsWith('/') || !normalized.endsWith('.md') || normalized.split('/').some((part) => !part || part === '..' || part === '.' || part.startsWith('.obsidian'))) {
    throw new Error('模板路径必须是 Vault 内的相对 Markdown 路径：' + path);
  }
}

export function validateTemplateFrontmatter(raw: string): void {
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return;
  try {
    const value = parse(match[1]);
    if (value !== null && (typeof value !== 'object' || Array.isArray(value))) throw new Error('frontmatter must be a YAML object');
  } catch (error) {
    throw new Error('模板 frontmatter YAML 无效：' + String(error));
  }
}

export function renderTemplate(raw: string, variables: Record<string, string>): string {
  const allowed = new Set(Object.keys(variables));
  const known = /{{([A-Za-z][A-Za-z0-9]*)}}/g;
  const remainder = raw.replace(known, '');
  if ((remainder.includes('{{') || remainder.includes('}}')) || /{{(?![A-Za-z][A-Za-z0-9]*}})/.test(raw)) {
    throw new Error('模板变量格式无效，请使用 {{variable}}。');
  }
  return raw.replace(/{{([A-Za-z][A-Za-z0-9]*)}}/g, (_match, name: string) => {
    if (!allowed.has(name)) throw new Error('模板包含未知变量：{{' + name + '}}');
    return variables[name] ?? '';
  });
}

export async function readTemplate(app: App, path: string, variables: Record<string, string>): Promise<string> {
  validateTemplatePath(path);
  const file = app.vault.getFileByPath(path) as TFile | null;
  if (!file || file.extension !== 'md') throw new Error('找不到模板文件：' + path);
  const rendered = renderTemplate(await app.vault.read(file), variables);
  validateTemplateFrontmatter(rendered);
  return rendered;
}

export async function createConfiguredNote(app: App, templatePath: string, directory: string, filename: string, variables: Record<string, string>, fallback: string): Promise<{ path: string; content: string; usedTemplater: boolean; interactiveProblem?: boolean; captureContentInBody?: boolean }> {
  validateTemplatePath(templatePath);
  const templateFile = app.vault.getFileByPath(templatePath) as TFile | null;
  if (!templateFile || templateFile.extension !== 'md') throw new Error('找不到模板文件：' + templatePath);
  const raw = await app.vault.read(templateFile);
  if (!templateUsesTemplater(raw)) {
    const content = renderTemplate(raw, variables);
    validateTemplateFrontmatter(content);
    return { path: directory + '/' + filename + '.md', content, usedTemplater: false, captureContentInBody: templateBody(raw).includes('{{content}}') };
  }
  const pluginManager = (app as any).plugins;
  const plugin = pluginManager?.getPlugin?.('templater-obsidian') ?? pluginManager?.plugins?.['templater-obsidian'];
  const runtime = plugin?.templater ?? plugin;
  if (!runtime || typeof runtime.create_new_note_from_template !== 'function') throw new Error('当前模板需要 Templater，但未找到可用的 Templater 运行时。');
  const expectedPath = directory + '/' + filename + '.md';
  const interactiveProblem = /tp\.user\.research_capture[\s\S]*["']problem["']/.test(raw);
  if (interactiveProblem) {
    if (typeof runtime.write_template_to_file !== 'function') throw new Error('当前 Problem 模板需要 Templater 的写入接口，但当前版本不支持。');
    const created = await app.vault.create(expectedPath, '');
    try {
      await runtime.write_template_to_file(templateFile, created);
      return { path: expectedPath, content: await app.vault.read(created), usedTemplater: true, interactiveProblem: true };
    } catch (error) {
      if (typeof app.vault.delete === 'function') await app.vault.delete(created);
      throw new Error('Templater 执行失败：' + String(error));
    }
  }
  const folder = app.vault.getAbstractFileByPath(directory) ?? directory;
  let created: TFile | undefined;
  try {
    created = await runtime.create_new_note_from_template(templateFile, folder, filename, false);
  } catch (firstError) {
    if (folder === directory) throw new Error('Templater 执行失败：' + String(firstError));
    try { created = await runtime.create_new_note_from_template(templateFile, directory, filename, false); }
    catch (secondError) { throw new Error('Templater 执行失败：' + String(secondError)); }
  }
  const target = created?.path === expectedPath ? created : (app.vault.getAbstractFileByPath(expectedPath) as TFile | null);
  if (!target || target.path !== expectedPath) {
    if (created && typeof app.vault.delete === 'function') await app.vault.delete(created);
    throw new Error('Templater 未按预期创建目标文件，请检查模板和目录设置。');
  }
  return { path: target.path, content: await app.vault.read(target), usedTemplater: true };
}
