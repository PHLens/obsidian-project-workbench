import type { App, EventRef } from 'obsidian';
import { isPathInDirectories, resolveDataScope } from '../model/data-scope';
import { parseNote } from '../model/frontmatter';
import { buildProjectSnapshot } from '../model/project-snapshot';
import { ambiguousBasenames, projectProgressRecords } from '../model/progress-index';
import { readValidationPlan, type ValidationPlan } from '../model/validation-plan';
import type { ChangeSummary, ProjectSnapshot, VaultFile } from '../model/types';
import type { ResearchWorkbenchSettings } from './settings-model';
import { ScopedFileCache } from './scoped-file-cache';
export interface ResearchContext { records: ChangeSummary[]; plans: Map<string, ValidationPlan>; snapshot?: ProjectSnapshot; }
export function researchContextFromFiles(files: VaultFile[], settings: ResearchWorkbenchSettings, projectPath?: string, problemPath?: string, duplicateNames?: ReadonlySet<string>): ResearchContext {
  const scope = { ...resolveDataScope(settings), ambiguousBasenames: duplicateNames }, plans = new Map<string, ValidationPlan>();
  for (const file of files) if (isPathInDirectories(file.path, scope.problemDirectories)) plans.set(file.path, readValidationPlan(file.content));
  const project = projectPath ? files.find(file => file.path === projectPath && parseNote(file).frontmatter.type === 'project') : undefined;
  const snapshot = project ? buildProjectSnapshot(files, project.path, { ...scope, progressHeading: settings.progressHeading, includeArchived: true }) : undefined;
  return { records: snapshot?.records ?? projectProgressRecords(files, '', problemPath ? [problemPath] : [], { ...scope, progressHeading: settings.progressHeading, allRecords: !problemPath }), plans, snapshot };
}
export class ResearchContextStore {
  private duplicateNames?: ReadonlySet<string>;
  private readonly cache = new ScopedFileCache(); private readonly dirty = new Set<string>(); private refs: EventRef[] = []; private disposed = false; private loading?: Promise<VaultFile[]>;
  constructor(private readonly app: App, private readonly settings: () => ResearchWorkbenchSettings, private readonly isTemplate: (path: string) => boolean) {}
  private roots(): string[] { const value = this.settings(); return [...value.projectDirectories, ...value.problemDirectories, ...value.experimentDirectories, ...value.recordDirectories]; }
  private watch(): void {
    if (this.refs.length || this.disposed) return;
    const changed = (path: string) => { if (!this.isTemplate(path) && (isPathInDirectories(path, this.roots()) || this.roots().some(root => root.startsWith(path + '/')))) this.dirty.add(path); };
    this.refs = [this.app.vault.on('modify', file => changed(file.path)), this.app.vault.on('create', file => changed(file.path)), this.app.vault.on('delete', file => changed(file.path)), this.app.vault.on('rename', (file, old) => { changed(old); changed(file.path); })];
  }
  private async files(): Promise<VaultFile[]> {
    if (this.disposed) return []; this.watch();
    if (this.loading) { await this.loading; return this.files(); }
    const roots = this.roots();
    const markdown = this.app.vault.getMarkdownFiles();
    this.duplicateNames = this.settings().experimentDirectories.length ? ambiguousBasenames(markdown) : undefined;
    const paths = markdown.filter(file => !this.isTemplate(file.path) && isPathInDirectories(file.path, roots));
    const forced = new Set(this.dirty); this.dirty.clear();
    const task = this.cache.load(paths, file => this.app.vault.read(file), forced, () => !this.disposed); this.loading = task;
    try { return await task; } finally { if (this.loading === task) this.loading = undefined; }
  }
  async load(projectPath?: string, problemPath?: string): Promise<ResearchContext> { return researchContextFromFiles(await this.files(), this.settings(), projectPath, problemPath, this.duplicateNames); }
  invalidate(path: string): void { this.dirty.add(path); }
  dispose(): void { this.disposed = true; this.refs.splice(0).forEach(ref => this.app.vault.offref?.(ref)); this.dirty.clear(); }
}
