import { Notice, type App } from 'obsidian';
import { isPathInDirectories } from '../model/data-scope';
import { resolveAssociationPath, stringLinks } from '../model/inbox';
import type { ProgressReference } from '../model/progress-markdown';
import type { ResearchWorkbenchSettings } from './settings-model';
import { dailyPlanKey, readDailyNoteConfiguration, resolveDailyNotePlan, type DailyNotePlan } from './daily-note-config';
import { ProgressCaptureModal, type ProgressCandidates, type ProgressFormInput } from './modals/progress-capture-modal';
import { readValidationPlan } from '../model/validation-plan';
import { normalizeReasoning, type ResearchReasoning } from '../model/research-reasoning';
import { validateResearchParents } from '../model/research-history';
import type { ChangeSummary } from '../model/types';
import { ResearchContextStore } from './research-context-store';
import { serializeResearchWrite, saveProgressRecord, type ProgressSaveResult } from './progress-writes';

export interface ProgressCaptureOptions { projectPath?: string; problemPath?: string; sourcePath?: string; initialBody?: string; initialReasoning?: ResearchReasoning; }
interface CaptureEntity extends ProgressReference { fields: Record<string, unknown>; kind: 'project' | 'problem'; }
const asMessage = (value: unknown) => value instanceof Error ? value.message : String(value);
function draftId(): string { return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
function sourceLink(reference: ProgressReference): string { return '[[' + reference.path.replace(/\.md$/, '') + '|' + reference.title.replace(/[\r\n\[\]|]/g, ' ') + ']]'; }

export class ProgressController {
  private pending?: Promise<ProgressSaveResult | null>; private modal?: ProgressCaptureModal; private disposed = false;
  templatePath = '';
  private readonly researchContext: ResearchContextStore;
  constructor(private readonly app: App, private readonly settings: () => ResearchWorkbenchSettings, private readonly afterSave: (result: ProgressSaveResult) => Promise<void> | void, private readonly clock: () => Date = () => new Date(), private readonly templateChanged: (path: string) => void = () => {}, private readonly cachedRecords: (projectPath?: string, problemPath?: string) => ChangeSummary[] | undefined = () => undefined) { this.researchContext = new ResearchContextStore(app, settings, path => this.isTemplate(path)); }
  async initialize(): Promise<void> {
    try {
      const config = await readDailyNoteConfiguration(this.app);
      this.setTemplate(config.template ? config.template.endsWith('.md') ? config.template : config.template + '.md' : '');
    } catch { this.setTemplate(''); }
  }
  private setTemplate(path: string): void { if (this.templatePath === path) return; this.templatePath = path; this.templateChanged(path); }
  private isTemplate(path: string): boolean { return path === this.templatePath || Object.values(this.settings().templatePaths).includes(path); }
  private entities(): CaptureEntity[] {
    const settings = this.settings(); const result: CaptureEntity[] = [];
    for (const file of this.app.vault.getMarkdownFiles()) {
      if (this.isTemplate(file.path)) continue;
      const project = isPathInDirectories(file.path, settings.projectDirectories), problem = isPathInDirectories(file.path, settings.problemDirectories);
      if (!project && !problem) continue;
      const fields = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {};
      if (fields.type !== 'project' && fields.type !== 'problem') continue;
      if (fields.type === 'project' ? !project : !problem) continue;
      result.push({ path: file.path, title: typeof fields.title === 'string' && fields.title.trim() ? fields.title.trim() : file.basename, fields, kind: fields.type });
    }
    return result.sort((a, b) => a.title.localeCompare(b.title) || a.path.localeCompare(b.path));
  }
  private candidates(): ProgressCandidates { const entities = this.entities(); return { projects: entities.filter(entity => entity.kind === 'project'), problems: entities.filter(entity => entity.kind === 'problem') }; }
  private projectForProblem(path: string, entities: CaptureEntity[]): string | undefined {
    const related = new Set<string>(), ancestors = new Set<string>(); let current: string | undefined = path;
    while (current && !ancestors.has(current)) {
      ancestors.add(current); const entity = entities.find(entity => entity.path === current); if (!entity) break;
      for (const link of [...stringLinks(entity.fields.project), ...stringLinks(entity.fields.projects), ...stringLinks(entity.fields.up)]) {
        const resolved = resolveAssociationPath(link, entities); if (resolved && entities.find(entity => entity.path === resolved)?.kind === 'project') related.add(resolved);
      }
      const parent = stringLinks(entity.fields.up).map(link => resolveAssociationPath(link, entities)).find(value => value && entities.find(entity => entity.path === value)?.kind === 'problem');
      current = parent;
    }
    for (const entity of entities.filter(entity => entity.kind === 'project')) if (stringLinks(entity.fields.problems).some(link => { const path = resolveAssociationPath(link, entities); return !!path && ancestors.has(path); })) related.add(entity.path);
    return related.size === 1 ? [...related][0] : undefined;
  }
  private initial(options: ProgressCaptureOptions): ProgressFormInput {
    const entities = this.entities(), projects = entities.filter(entity => entity.kind === 'project'), problems = entities.filter(entity => entity.kind === 'problem');
    const explicit = !!(options.projectPath || options.problemPath);
    const active = this.app.workspace.getActiveFile?.();
    const sourcePath = options.sourcePath ?? options.problemPath ?? options.projectPath ?? active?.path;
    const source = sourcePath ? this.app.vault.getFileByPath(sourcePath) : undefined;
    const fields = source ? this.app.metadataCache.getFileCache(source)?.frontmatter ?? {} : {};
    const unique = (values: unknown, choices: CaptureEntity[]) => { const matches = [...new Set(stringLinks(values).map(link => resolveAssociationPath(link, choices)).filter((value): value is string => !!value))]; return matches.length === 1 ? matches[0] : undefined; };
    let projectPath = options.projectPath, problemPath = options.problemPath;
    if (!explicit && source && !this.isTemplate(source.path)) {
      if (problems.some(problem => problem.path === source.path)) problemPath = source.path;
      else if (projects.some(project => project.path === source.path)) projectPath = source.path;
      else { problemPath = unique(fields.problems, problems); projectPath = unique([...stringLinks(fields.project), ...stringLinks(fields.projects)], projects); }
    }
    if (!projectPath && problemPath) projectPath = this.projectForProblem(problemPath, entities);
    let body = options.initialBody ?? (!explicit ? this.app.workspace.activeEditor?.editor?.getSelection() ?? '' : '');
    if (source && !entities.some(entity => entity.path === source.path) && !this.isTemplate(source.path) && !isPathInDirectories(source.path, this.settings().recordDirectories)) {
      const link = sourceLink({ path: source.path, title: source.basename });
      if (!body.includes(link)) body = body + '\n\n相关材料：' + link;
    }
    return { title: '', body, projectPath, problemPath, reasoning: options.initialReasoning };
  }
  recordResearch(options: ProgressCaptureOptions = {}): Promise<ProgressSaveResult | null> {
    if (this.pending) { this.modal?.focusBody(); return this.pending; }
    const task = this.open(options); this.pending = task;
    const clear = () => { if (this.pending === task) { this.pending = undefined; this.modal = undefined; } };
    void task.then(clear, clear); return task;
  }
  private async open(options: ProgressCaptureOptions): Promise<ProgressSaveResult | null> {
    if (this.disposed) throw new Error('记录功能已关闭，请重新加载 Workbench。');
    const now = this.clock(), initial = this.initial(options), id = draftId();
    let plan: DailyNotePlan | undefined, configurationError = '';
    try { plan = await resolveDailyNotePlan(this.app, this.settings(), now); this.setTemplate(plan.templatePath); }
    catch (error) { configurationError = asMessage(error); }
    if (this.disposed) return null;
    return new Promise(resolve => {
      this.modal = new ProgressCaptureModal(this.app, {
        loadParents: async (project, problem) => this.cachedRecords(project, problem) ?? (await this.researchContext.load(project, problem)).records,
        initial, candidates: () => this.candidates(), destination: () => plan ? '保存到：' + plan.path + ' · ' + plan.time : configurationError,
        submit: async input => {
          if (this.disposed) throw new Error('记录功能已关闭，请重新加载 Workbench。');
          const current = await resolveDailyNotePlan(this.app, this.settings(), now); this.setTemplate(current.templatePath);
          if (!plan || dailyPlanKey(current) !== dailyPlanKey(plan)) { plan = current; throw new Error('日记保存位置或配置已变更，请确认显示的目标后再次保存。'); }
          const choices = this.candidates();
          const reference = (path: string | undefined, candidates: ProgressReference[], label: string) => { if (!path) return undefined; const selected = candidates.find(candidate => candidate.path === path); if (!selected) throw new Error(label + '已不在配置范围中，请重新选择或清空。'); return selected; };
          const project = reference(input.projectPath, choices.projects, '关联项目'), problem = reference(input.problemPath, choices.problems, '关联问题');
          const result = await serializeResearchWrite(this.app, async () => {
            let inherited = {};
            if (input.inheritPlan && problem) {
              const file = this.app.vault.getFileByPath(problem.path); if (!file) throw new Error('关联问题已不存在，请重新选择。');
              inherited = readValidationPlan(await this.app.vault.read(file));
            }
            const reasoning = normalizeReasoning({ ...inherited, ...normalizeReasoning(input.reasoning) });
            if (reasoning.parents?.length) validateResearchParents(undefined, reasoning.parents, (await this.researchContext.load()).records);
            const result = await saveProgressRecord(this.app, current, { id, date: current.date, time: current.time, title: input.title, body: input.body, project, problem, reasoning, reasoningOrigin: 'capture', planSource: Object.keys(inherited).length ? problem?.path : undefined }, [...choices.projects, ...choices.problems]);
            this.researchContext.invalidate(result.path); return result;
          });
          if (!this.disposed) {
            try { await this.afterSave(result); } catch { new Notice('进展已保存；工作台刷新失败，请重新打开工作台查看。'); }
            this.savedNotice(result, options.sourcePath ?? '');
          }
          return result;
        },
        saved: result => resolve(result), cancelled: () => resolve(null),
      });
      this.modal.open();
    });
  }
  private savedNotice(result: ProgressSaveResult, source: string): void {
    if (typeof document === 'undefined') { new Notice('已记录到 ' + result.path); return; }
    const fragment = document.createDocumentFragment(); fragment.append('进展已保存。 ');
    const link = document.createElement('a'); link.href = '#'; link.textContent = '原文 / 修改';
    link.onclick = event => { event.preventDefault(); void this.app.workspace.openLinkText(result.path + '#^wb-progress-' + result.entry.id, source, false); };
    fragment.append(link); new Notice(fragment);
  }
  dispose(): void { this.disposed = true; this.researchContext.dispose(); this.modal?.close(); }
}
