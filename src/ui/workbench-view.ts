import { ItemView, Notice, TFile, WorkspaceLeaf, Menu, ConfirmationModal, type EventRef, type ViewStateResult } from 'obsidian';
import { buildProjectIndex, buildProjectSnapshot, buildTimelineEvents } from '../model/project-snapshot';
import { parseNote, parseNotes, primeParsedNotes, titleFor } from '../model/frontmatter';
import { buildInboxIndex, resolveAssociationPath, stringLinks, type InboxEntry, type InboxStatus } from '../model/inbox';
import type { ProjectSnapshot, ProjectSummary, TimelineEvent, VaultFile, ChangeSummary } from '../model/types';
import { DEFAULT_WORKBENCH_STATE, type WorkbenchViewState } from '../model/view-state';
import { renderWorkbench, type WorkbenchActions } from './components/workbench-shell';
import { ProjectWizard, type ProjectWizardResult } from './modals/project-wizard';
import { TaskModal } from './modals/task-modal';
import { ProblemModal } from './modals/problem-modal';
import { createProjectBundle, createProblemForProject, createTaskEntry, archiveEntity, updateTask, writeFrontmatterWithExpectedHash, linkExistingProblemToProject, sha256 } from './vault-writes';
import { EditProblemModal } from './modals/edit-problem-modal';
import { AssociateProblemModal } from './modals/associate-problem-modal';
import { EditGoalsModal } from './modals/edit-goals-modal';
import { EditTaskModal } from './modals/edit-task-modal';
import { InboxCaptureModal, type CaptureContext, type CaptureCandidates } from './modals/inbox-capture-modal';
import { InboxAssociationsModal } from './modals/inbox-associations-modal';
import { createInboxEntry, updateInboxAssociations, changeInboxState } from './inbox-writes';
import { getPropertySuggestions, saveInlineProperty, PROPERTY_LABELS, type EditableProperty, type EntityKind } from './property-model';
import { openPropertyEditor } from './components/property-editor';
import { createRefreshScheduler, type RefreshScheduler } from './refresh-scheduler';
import { ScopedFileCache } from './scoped-file-cache';
import { getUnassociatedProblemCandidates } from './problem-candidates';
import { allDataDirectories, isPathInDirectories, resolveDataScope, type WorkbenchDataScope } from '../model/data-scope';
import { attachColumnLayout, normalizeColumnPreferences, type ColumnLayoutController, type ColumnPreferences } from './column-layout';
import { readNextSteps } from '../model/next-steps';
import { normalizeTemplatePaths, type TemplatePaths } from './template-renderer';
import { CAPTURE_KINDS, captureDestinations, effectiveInputDirectories, normalizeCaptureDirectories, type CaptureDirectories } from '../model/capture-directories';
import { WorkbenchNavigation, restoreWorkbenchLocation, type WorkbenchLocation } from './workbench-navigation';
import type { ProgressCaptureOptions } from './progress-controller';
import type { ProgressSaveResult } from './progress-writes';
import { findProgressEntry, parseProgressEntries } from '../model/progress-markdown';
import { setProjectProblemFocus } from './project-focus-writes';

import { DEFAULT_SETTINGS, type ResearchWorkbenchSettings } from './settings-model';
import { ResearchAnchorModal } from './modals/research-anchor-modal';
import { ValidationPlanModal } from './modals/validation-plan-modal';
import { ResearchReasoningModal } from './modals/research-reasoning-modal';
import { readValidationPlan } from '../model/validation-plan';
import { writeResearchAnchor, writeProblemPlan, writeRecordReasoning } from './research-writes';
import { WritingController } from './writing-controller';
import { buildWritingIndex } from '../model/writing-index';
import { ResearchContextStore, researchContextFromFiles } from './research-context-store';

interface ColumnStorage { preferences?: Partial<ColumnPreferences>; templatePaths?: Partial<TemplatePaths>; progressHeading?: string; progressTemplatePath?: string; recordResearch?: (options: ProgressCaptureOptions) => Promise<ProgressSaveResult | null>; save?: (value: ColumnPreferences) => void | Promise<void>; }
type WorkbenchScopeSettings = Partial<WorkbenchDataScope> & { captureDirectories?: Partial<CaptureDirectories> };

export const VIEW_TYPE_RESEARCH_WORKBENCH = 'research-workbench';
export class ResearchWorkbenchView extends ItemView {
  private writingController?: WritingController;
  private dataScope: WorkbenchDataScope;
  private captureDirectories: CaptureDirectories;
  private inputFallback: string[];
  private columnPreferences: ColumnPreferences;
  private templatePaths: TemplatePaths;
  private progressHeading = 'Research';
  private progressTemplatePath = '';
  private panelCleanup?: () => void;
  private researchContext?: ResearchContextStore;
  private columnController?: ColumnLayoutController;
  private columnRoot?: HTMLElement;
  private snapshot: ProjectSnapshot | null = null;
  private cachedFiles: VaultFile[] | null = null;
  private cachedProjects: ProjectSummary[] = [];
  private cachedEvents: TimelineEvent[] = [];
  private inbox: InboxEntry[] = [];
  private readonly fileCache = new ScopedFileCache();
  private readonly dirtyPaths = new Set<string>();
  private refreshTask: Promise<void> | null = null;
  private refreshPending = false;
  private refreshScheduler: RefreshScheduler | null = null;
  private queryRenderTimer: ReturnType<typeof setTimeout> | undefined;
  private closePropertyEditor: (() => void) | undefined;
  private disposed = false;
  private opened = false;
  private lifecycleVersion = 0;
  private renderPending = false;
  private readonly eventDisposers: Array<() => void> = [];
  private readonly workbenchLeaf: WorkspaceLeaf;
  navigation = true;
  private readonly pageHistory = new WorkbenchNavigation();
  private projectPath = '';
  private state: WorkbenchViewState = { ...DEFAULT_WORKBENCH_STATE, projectPath: this.projectPath };
  constructor(leaf: WorkspaceLeaf, dataScope: WorkbenchScopeSettings = {}, private readonly columnStorage: ColumnStorage = {}) {
    super(leaf); this.workbenchLeaf = leaf;
    this.captureDirectories = normalizeCaptureDirectories(dataScope.captureDirectories); this.inputFallback = dataScope.inputDirectories ?? [];
    this.dataScope = { ...resolveDataScope(dataScope), inputDirectories: effectiveInputDirectories(this.captureDirectories, this.inputFallback) };
    this.columnPreferences = normalizeColumnPreferences(columnStorage.preferences); this.templatePaths = normalizeTemplatePaths(columnStorage.templatePaths); this.progressHeading = columnStorage.progressHeading ?? 'Research'; this.progressTemplatePath = columnStorage.progressTemplatePath ?? '';
  }
  getViewType(): string { return VIEW_TYPE_RESEARCH_WORKBENCH; }
  getDisplayText(): string { return 'Project Workbench'; }
  getIcon(): string { return 'layout-dashboard'; }
  getState(): Record<string, unknown> { return { ...this.location().state, scrollTop: this.contentEl.scrollTop }; }
  async setState(value: unknown, result: ViewStateResult): Promise<void> {
    const current = this.location(); const next = restoreWorkbenchLocation(value, current);
    if (JSON.stringify(current) === JSON.stringify(next)) { result.history = false; await super.setState(value, result); return; }
    result.history = this.pageHistory.visit(current, next);
    const rebuild = next.state.projectPath !== this.projectPath || next.state.includeArchived !== this.state.includeArchived;
    this.closePropertyEditor?.();
    if (this.queryRenderTimer !== undefined) clearTimeout(this.queryRenderTimer);
    this.queryRenderTimer = undefined;
    this.state = next.state; this.projectPath = next.state.projectPath;
    if (rebuild) this.rebuildCachedSnapshot();
    this.renderCurrent(); this.contentEl.scrollTop = next.scrollTop;
    await super.setState(value, result);
  }
  private location(): WorkbenchLocation { return { state: JSON.parse(JSON.stringify(this.state)), scrollTop: this.contentEl.scrollTop }; }
  private navigate(patch: Partial<WorkbenchViewState>): void { this.navigateTo({ state: { ...this.state, ...patch }, scrollTop: 0 }); }
  private navigateTo(location?: WorkbenchLocation): void {
    if (!location) return;
    const state = { ...location.state, scrollTop: location.scrollTop };
    const task = typeof this.workbenchLeaf.setViewState === 'function' ? this.workbenchLeaf.setViewState({ type: VIEW_TYPE_RESEARCH_WORKBENCH, state }) : this.setState(state, { history: false });
    void task.catch(error => new Notice('无法切换工作台页面：' + String(error)));
  }
  async onOpen(): Promise<void> {
    if (this.opened) return;
    this.opened = true; this.disposed = false; this.lifecycleVersion++;
    this.refreshScheduler = createRefreshScheduler(() => { if (this.dirtyPaths.size && this.isViewVisible()) void this.refresh(); });
    const changed = (path: string) => {
      if (this.disposed) return;
      if (this.isTemplatePath(path)) return;
      const directories = allDataDirectories(this.dataScope);
      if (isPathInDirectories(path, directories) || directories.some((directory) => directory.startsWith(`${path}/`))) {
        this.dirtyPaths.add(path); this.refreshScheduler?.request();
      }
    };
    this.watch(this.app.vault.on('modify', (file) => { if (file.path.endsWith('.md')) changed(file.path); }), this.app.vault);
    this.watch(this.app.vault.on('create', (file) => changed(file.path)), this.app.vault);
    this.watch(this.app.vault.on('delete', (file) => changed(file.path)), this.app.vault);
    this.watch(this.app.vault.on('rename', (file, oldPath) => { changed(oldPath); changed(file.path); }), this.app.vault);
    const catchUp = () => {
      if (this.disposed || this.refreshTask || (!this.dirtyPaths.size && !this.renderPending) || !this.isViewVisible()) return;
      void this.refresh();
    };
    if (typeof this.app.workspace?.on === 'function') {
      this.watch(this.app.workspace.on('active-leaf-change', (leaf) => { if (leaf === this.workbenchLeaf) catchUp(); }), this.app.workspace);
      this.watch(this.app.workspace.on('layout-change', catchUp), this.app.workspace);
    }
    const doc = this.contentEl?.ownerDocument;
    if (doc) { doc.addEventListener('visibilitychange', catchUp); this.eventDisposers.push(() => doc.removeEventListener('visibilitychange', catchUp)); }
    await this.refresh();
  }
  private watch(ref: EventRef, source: { offref?: (ref: EventRef) => void }): void { this.eventDisposers.push(() => source.offref?.(ref)); }
  private isViewVisible(): boolean {
    const element = this.containerEl ?? this.contentEl;
    if (element?.ownerDocument?.hidden) return false;
    return typeof element?.isShown === 'function' ? element.isShown() : true;
  }
  async onClose(): Promise<void> { this.onunload(); }
  onunload(): void {
    this.disposed = true; this.lifecycleVersion++; this.refreshTask = null; this.refreshPending = false;
    this.opened = false;
    this.eventDisposers.splice(0).forEach((dispose) => dispose());
    this.writingController?.dispose(); this.writingController = undefined;
    this.panelCleanup?.(); this.panelCleanup = undefined; this.researchContext?.dispose(); this.researchContext = undefined;
    this.columnController?.dispose(); this.columnController = undefined; this.columnRoot = undefined;
    this.refreshScheduler?.dispose(); this.closePropertyEditor?.();
    if (this.queryRenderTimer !== undefined) clearTimeout(this.queryRenderTimer);
    this.queryRenderTimer = undefined;
  }
  setDataScope(dataScope: WorkbenchScopeSettings): void {
    this.captureDirectories = normalizeCaptureDirectories(dataScope.captureDirectories); this.inputFallback = dataScope.inputDirectories ?? [];
    const next = { ...resolveDataScope(dataScope), inputDirectories: effectiveInputDirectories(this.captureDirectories, this.inputFallback) };
    const signature = (scope: WorkbenchDataScope) => JSON.stringify(Object.entries(scope).map(([key, roots]) => [key, [...roots].sort()]));
    const changed = signature(next) !== signature(this.dataScope);
    this.dataScope = next; if (changed) void this.refresh();
  }
  setColumnPreferences(value: ColumnPreferences): void {
    this.columnPreferences = normalizeColumnPreferences(value);
    this.columnController?.update(this.columnPreferences);
  }
  setTemplatePaths(value: Partial<TemplatePaths>): void {
    const next = normalizeTemplatePaths(value);
    const signature = (paths: TemplatePaths) => JSON.stringify([...new Set(Object.values(paths).filter(path => path && isPathInDirectories(path, allDataDirectories(this.dataScope))))].sort());
    const changed = signature(next) !== signature(this.templatePaths);
    this.templatePaths = next;
    if (changed && this.opened && !this.disposed) void this.refresh();
  }
  setProgressHeading(value: string): void { if (value === this.progressHeading) return; this.progressHeading = value; this.rebuildCachedSnapshot(); this.renderCurrent(); }
  setProgressTemplatePath(path: string): void {
    if (path === this.progressTemplatePath) return;
    const changed = [path, this.progressTemplatePath].some(value => value && isPathInDirectories(value, allDataDirectories(this.dataScope)));
    this.progressTemplatePath = path; if (changed && this.opened && !this.disposed) void this.refresh();
  }
  getProgressContext(): CaptureContext { const focused = this.snapshot?.problems.filter(problem => problem.focus) ?? []; return { projectPath: this.projectPath || undefined, problemPath: focused.length === 1 ? focused[0].path : undefined }; }
  async refreshProgressRecord(path: string): Promise<void> { await this.refreshAffected(path); }
  private isTemplatePath(path: string): boolean { return path === this.progressTemplatePath || Object.values(this.templatePaths).some((templatePath) => templatePath === path); }
  private requireDirectory(key: keyof WorkbenchDataScope): string {
    const directory = this.dataScope[key][0];
    const labels: Record<keyof WorkbenchDataScope, string> = { projectDirectories: '项目', problemDirectories: '问题', taskDirectories: '任务', inputDirectories: '待讨论输入', recordDirectories: '进展记录', writingDirectories: '写作' };
    if (!directory) throw new Error(`请先在插件设置中配置${labels[key]}目录。`);
    return directory;
  }
  private async files(generation = this.lifecycleVersion): Promise<VaultFile[]> {
    const directories = allDataDirectories(this.dataScope);
    const files = this.app.vault.getMarkdownFiles().filter((file) => !this.isTemplatePath(file.path) && isPathInDirectories(file.path, directories));
    const forced = new Set(this.dirtyPaths); this.dirtyPaths.clear();
    return this.fileCache.load(files, (file) => this.app.vault.read(file), forced, () => !this.disposed && generation === this.lifecycleVersion);
  }
  async refresh(): Promise<void> {
    if (this.disposed) return;
    if (this.refreshTask) { this.refreshPending = true; return this.refreshTask; }
    const generation = this.lifecycleVersion;
    const task = this.loadAndRender(generation); this.refreshTask = task;
    try { await task; } catch (error) { if (!this.disposed && generation === this.lifecycleVersion) new Notice(String(error)); }
    finally {
      if (this.refreshTask === task) {
        this.refreshTask = null;
        if (!this.disposed && generation === this.lifecycleVersion && (this.dirtyPaths.size || this.refreshPending)) this.refreshScheduler?.request();
      }
    }
  }
  private async loadAndRender(generation: number): Promise<void> {
    do {
      this.refreshPending = false;
      const files = await this.files(generation); if (this.disposed || generation !== this.lifecycleVersion) return;
      this.cachedFiles = files;
      if (!this.isViewVisible()) { this.renderPending = true; return; }
      const ready = await primeParsedNotes(files, () => !this.disposed && generation === this.lifecycleVersion && this.isViewVisible());
      if (!ready) { if (!this.disposed && generation === this.lifecycleVersion) this.renderPending = true; return; }
      this.rebuildCachedSnapshot(); this.render();
    } while (!this.disposed && generation === this.lifecycleVersion && this.refreshPending);
  }
  private async refreshAffected(...paths: string[]): Promise<void> { paths.forEach((path) => this.dirtyPaths.add(path)); await this.refresh(); }
  private rebuildCachedSnapshot(): void {
    if (!this.cachedFiles) return;
    this.inbox = buildInboxIndex(this.cachedFiles, { inputDirectories: this.dataScope.inputDirectories, includeArchived: false });
    this.cachedProjects = buildProjectIndex(this.cachedFiles, { includeArchived: this.state.includeArchived, projectDirectories: this.dataScope.projectDirectories });
    if (!this.cachedProjects.length) { this.snapshot = null; this.cachedEvents = []; this.projectPath = ''; this.state.projectPath = ''; this.state.expandedNextSteps = []; return; }
    if (!this.cachedProjects.some((project) => project.path === this.projectPath)) { this.projectPath = this.cachedProjects[0].path; this.state.expandedNextSteps = []; }
    this.state.projectPath = this.projectPath;
    this.snapshot = buildProjectSnapshot(this.cachedFiles, this.projectPath, { includeArchived: this.state.includeArchived, ...this.dataScope, progressHeading: this.progressHeading });
    this.state.expandedNextSteps = this.state.expandedNextSteps.filter(path => this.snapshot!.problems.some(problem => problem.path === path));
    this.cachedEvents = buildTimelineEvents(this.cachedFiles, this.snapshot, { recordDirectories: this.dataScope.recordDirectories });
  }
  private getWritingController(): WritingController {
    return this.writingController ??= new WritingController(this.app, {
      scope: () => ({ writingDirectories: this.dataScope.writingDirectories, templatePaths: Object.values(this.templatePaths) }),
      projectPath: () => this.projectPath, files: () => this.cachedFiles ?? [],
      saved: async path => { this.state.writing = { selectedPath: path }; await this.refreshAffected(path); },
    });
  }
  async openWriting(): Promise<void> { this.navigate({ panel: 'writing' }); }
  private captureContext(context?: CaptureContext): CaptureContext {
    if (context?.problemPath) return { ...context, projectPath: context.projectPath ?? (this.snapshot?.problems.some((problem) => problem.path === context.problemPath) ? this.projectPath : undefined) };
    if (context) return context;
    if (this.state.panel === 'inbox') {
      const association = this.state.inboxAssociation;
      return association?.kind === 'project' ? { projectPath: association.path } : association ? this.captureContext({ problemPath: association.path }) : {};
    }
    return this.projectPath ? { projectPath: this.projectPath } : {};
  }
  private candidates(): CaptureCandidates {
    const files = this.cachedFiles ?? [];
    return { projects: buildProjectIndex(files, { includeArchived: true, projectDirectories: this.dataScope.projectDirectories }),
      problems: parseNotes(files.filter((file) => isPathInDirectories(file.path, this.dataScope.problemDirectories))).filter((note) => note.frontmatter.type === 'problem').map((note) => ({ path: note.path, title: titleFor(note), archived: note.frontmatter.archived === true || note.frontmatter.status === 'archived' })),
      notes: this.app.vault.getMarkdownFiles().map((file) => ({ path: file.path, title: file.basename })) };
  }
  private actions(): WorkbenchActions {
    const writing = this.getWritingController();
    const run = (task: Promise<void>) => { void task.catch(error => new Notice(String(error))); };
    return {
      writingActions: {
        importWritingMaterials: path => run(writing.importMaterials(path)),
        selectWriting: path => this.navigate({ panel: 'writing', writing: { selectedPath: path } }),
        createWriting: () => writing.create(), associateWriting: () => run(writing.associate()),
        initializeWriting: path => run(writing.initialize(path)), editWritingSummary: path => run(writing.editSummary(path)),
        editWritingArgument: path => run(writing.editArgument(path)), openWritingRegion: (path, region) => run(writing.open(path, region)),
        addWritingMaterial: (path, material) => run(writing.material(path, material)), removeWritingMaterial: (path, id) => run(writing.removeMaterial(path, id)),
        openWritingMaterial: (path, link) => run(writing.source(path, link)), openWritingSettings: () => {
          const app = this.app as unknown as { setting?: { open(): void; openTabById(id: string): void } };
          app.setting?.open(); app.setting?.openTabById('research-workbench');
        },
      },
      editResearchAnchor: () => void this.editResearchAnchor().catch(error => new Notice(String(error))),
      editValidationPlan: path => void this.editValidationPlan(path).catch(error => new Notice(String(error))),
      supplementRecord: record => void this.supplementRecord(record).catch(error => new Notice(String(error))),
      continueRecord: record => {
        if (!record.entryId || !record.blockId || !this.columnStorage.recordResearch) return;
        void this.columnStorage.recordResearch({ projectPath: this.projectPath, problemPath: record.problemPaths?.length === 1 ? record.problemPaths[0] : undefined, initialReasoning: { parents: [{ path: record.path, entryId: record.entryId, blockId: record.blockId, title: record.title }] } }).catch(error => new Notice(String(error)));
      },
      setHistoryState: history => { this.state.history = history; },
      goHome: () => this.navigate({ panel: 'workspace', query: '', inboxAssociation: null }),
      goBack: () => this.navigateTo(this.pageHistory.back()), goForward: () => this.navigateTo(this.pageHistory.forward()),
      selectProject: (path) => this.navigate({ projectPath: path, panel: 'workspace', query: '', inboxAssociation: null, expandedNextSteps: path === this.projectPath ? this.state.expandedNextSteps : [], writing: path === this.projectPath ? this.state.writing : {}, history: path === this.projectPath ? this.state.history : {} }),
      setNextStepsExpanded: (path, expanded) => { this.state.expandedNextSteps = expanded ? [...new Set([...this.state.expandedNextSteps, path])] : this.state.expandedNextSteps.filter(value => value !== path); },
      openNextSteps: problem => { void this.openNextSteps(problem.path).catch(error => new Notice(String(error))); },
      selectPanel: (panel) => { if (panel === 'inbox') { void this.openGlobalInbox(); return; } this.navigate({ panel }); },
      setProblemFilter: (filter) => { this.state.problemFilter = filter; this.renderCurrent(); },
      setQuery: (query) => { this.state.query = query; if (this.queryRenderTimer !== undefined) clearTimeout(this.queryRenderTimer); this.queryRenderTimer = setTimeout(() => { this.queryRenderTimer = undefined; this.renderCurrent(); }, 40); },
      setFilters: (filters) => {
        const includeArchived = (filters.__includeArchived ?? []).includes('true');
        this.state.status = filters.status ?? []; this.state.stage = filters.stage ?? []; this.state.researchRole = filters.researchRole ?? []; this.state.sources = filters.sources ?? [];
        this.state.fullText = (filters.__fullText ?? []).includes('true');
        if (this.state.includeArchived !== includeArchived) { this.state.includeArchived = includeArchived; this.rebuildCachedSnapshot(); }
        this.renderCurrent();
      },
      toggleFullText: (value) => { this.state.fullText = value; this.renderCurrent(); },
      openProjectNote: () => this.navigate({ panel: 'project-note' }),
      openProblem: (problem) => void this.openFile(problem.path), createProject: () => void this.openProjectWizard(), createProblem: () => void this.createProblem(), createTask: () => void this.createTask(),
      projectContextMenu: (path, event) => this.showProjectContextMenu(path, event), openTask: (path) => void this.openFile(path), editTask: (path) => void this.editTask(path), associateProblem: () => void this.associateProblem(),
      recordProgress: context => {
        if (!this.columnStorage.recordResearch) { new Notice('记录进展功能尚未初始化，请重新加载插件。'); return; }
        void this.columnStorage.recordResearch(this.captureContext(context)).catch(error => new Notice(String(error)));
      },
      recordIdea: (context) => void this.openCapture('new', this.captureContext(context)), addExistingNote: (context) => void this.openCapture('reference', this.captureContext(context)),
      openGoals: () => this.navigate({ panel: 'goals' }), editGoals: () => void this.editGoals(), openRecords: () => this.navigate({ panel: 'records' }), openRecord: record => void this.openProgressSource(record).catch(error => new Notice(String(error))),
      openPendingInbox: () => void this.openGlobalInbox(),
      openInbox: () => this.viewMaterial('project', this.projectPath), archive: (path) => void this.archive(path), edit: (path) => void this.editProblem(path),
      editProperty: (path, entity, field, anchor) => void this.editInlineProperty(path, entity, field, anchor).catch((error) => new Notice(String(error))),
      toggleFocus: (problem) => void this.toggleFocus(problem.path, problem.focus), openEvent: (event) => void (event.kind === 'record' ? this.openProgressSource(event) : this.openFile(event.path)).catch(error => new Notice(String(error))), openPending: (input) => void this.openFile(input.path),
      transitionPending: (input, status) => void this.transitionPending(input.path, status), openSource: (entry) => this.openSource(entry),
      editInputAssociations: (entry) => void this.editInputAssociations(entry).catch((error) => new Notice(String(error))), viewMaterial: (kind, path) => this.viewMaterial(kind, path),
      setInboxView: (view) => { this.state.inboxView = view; this.renderCurrent(); }, setInboxKind: (kind) => { this.state.inboxKind = kind; this.renderCurrent(); },
      clearInboxAssociation: () => this.navigate({ inboxAssociation: null }),
    };
  }
  private viewMaterial(kind: 'project' | 'problem', path: string): void { this.navigate({ panel: 'inbox', inboxAssociation: path ? { kind, path } : null, inboxView: 'all', query: '' }); }
  private renderCurrent(): void { if (this.cachedFiles && !this.disposed) this.render(); }
  private render(): void {
    if (!this.isViewVisible()) { this.renderPending = true; return; }
    this.renderPending = false;
    let inboxProblemPaths: string[] = [];
    const association = this.state.inboxAssociation;
    if (association?.kind === 'project' && this.cachedFiles && this.cachedProjects.some((project) => project.path === association.path)) inboxProblemPaths = buildProjectSnapshot(this.cachedFiles, association.path, { includeArchived: true, ...this.dataScope }).problems.map((problem) => problem.path);
    const active = this.contentEl.ownerDocument.activeElement;
    const composing = active && this.contentEl.contains(active) && active.matches('input.rw-search[data-composing="true"]');
    if (!composing) { this.panelCleanup?.(); this.panelCleanup = undefined; this.columnController?.dispose(); this.columnController = undefined; this.columnRoot = undefined; }
    const root = renderWorkbench(this.contentEl, { registerPanelCleanup: dispose => { this.panelCleanup = dispose; }, state: this.state, projects: this.cachedProjects, snapshot: this.snapshot, events: this.cachedEvents, inbox: this.inbox, files: this.cachedFiles ?? [], inboxProblemPaths, inputConfigured: this.dataScope.inputDirectories.length > 0,
      writingContext: { drafts: buildWritingIndex(this.cachedFiles ?? [], { projectPath: this.projectPath, writingDirectories: this.dataScope.writingDirectories }), selectedPath: this.state.writing?.selectedPath,
        configured: this.dataScope.writingDirectories.length > 0, projectTitle: this.snapshot?.project.title ?? '',
        projectClaim: this.cachedFiles?.find(file => file.path === this.projectPath) ? String(parseNote(this.cachedFiles.find(file => file.path === this.projectPath)!).frontmatter.paper_claim ?? '') : undefined },
      navigation: { canGoBack: this.pageHistory.canGoBack, canGoForward: this.pageHistory.canGoForward } }, this.actions());
    if (root !== this.columnRoot) {
      this.columnRoot = root;
      this.columnController = attachColumnLayout(root, this.columnPreferences, value => {
        this.columnPreferences = value;
        void Promise.resolve().then(() => this.columnStorage.save?.(value)).catch(error => new Notice('无法保存栏布局：' + String(error)));
      });
    }
  }
  private async openCapture(mode: 'new' | 'reference', context: CaptureContext = {}): Promise<void> {
    const directories = (): CaptureDirectories => ({
      paper: captureDestinations('paper', this.captureDirectories, this.inputFallback),
      idea: captureDestinations('idea', this.captureDirectories, this.inputFallback),
      note: captureDestinations('note', this.captureDirectories, this.inputFallback),
    });
    new InboxCaptureModal(this.app, { mode, kind: mode === 'new' ? 'idea' : 'note', context, directories, candidates: this.candidates(), submit: async (input) => {
      if (!CAPTURE_KINDS.includes(input.kind)) throw new Error('请选择有效的资料类型。');
      if (!input.directory || !directories()[input.kind].includes(input.directory)) throw new Error('保存目录配置已变更，请重新选择该类型的保存目录。');
      const path = await createInboxEntry(this.app, input, input.directory, this.templatePaths); await this.refreshAffected(path);
    } }).open();
  }
  private async editInlineProperty(path: string, entity: EntityKind, field: EditableProperty, anchor: HTMLElement): Promise<void> {
    const file = this.app.vault.getFileByPath(path); if (!file) throw new Error('笔记已不存在，请重新加载。');
    const raw = await this.app.vault.read(file); if (!anchor.isConnected || this.disposed) return;
    const fm = parseNote({ path, content: raw }).frontmatter; const expectedHash = sha256(raw);
    const value = field === 'tags' ? stringLinks(fm.tags) : typeof fm[field] === 'string' ? fm[field] as string : '';
    this.closePropertyEditor = openPropertyEditor(anchor, { label: field === 'status' ? (entity === 'problem' ? '问题状态' : '项目状态') : PROPERTY_LABELS[field], mode: field === 'tags' ? 'tags' : field === 'current_gate' || field === 'next_milestone' ? 'text' : 'single', value,
      choices: getPropertySuggestions((this.cachedFiles ?? []).filter((item) => isPathInDirectories(item.path, entity === 'project' ? this.dataScope.projectDirectories : this.dataScope.problemDirectories)), entity, field),
      onSave: async (value) => { await saveInlineProperty(this.app, path, expectedHash, field, value); await this.refreshAffected(path); } });
  }
  private async editInputAssociations(entry: InboxEntry): Promise<void> {
    const file = this.app.vault.getFileByPath(entry.path); if (!file) throw new Error('资料笔记已不存在。');
    const raw = await this.app.vault.read(file); const current = buildInboxIndex([{ path: entry.path, content: raw }], { includeArchived: true })[0];
    if (!current) throw new Error('资料记录已改变，请重新加载。');
    const expectedHash = sha256(raw); const candidates = this.candidates();
    new InboxAssociationsModal(this.app, current, candidates, async (links) => {
      await updateInboxAssociations(this.app, entry.path, expectedHash, links);
      await this.refreshAffected(entry.path);
    }, { onClose: () => this.renderCurrent() }).open();
  }
  private openSource(entry: InboxEntry): void {
    const value = entry.sourceValue?.trim(); if (!value) return;
    if (/^https?:\/\//i.test(value)) { window.open(value, '_blank', 'noopener,noreferrer'); return; }
    const path = resolveAssociationPath(value, this.app.vault.getMarkdownFiles());
    if (path) void this.openFile(path); else new Notice('无法找到关联的来源笔记。');
  }
  private async openProgressSource(record: ChangeSummary | TimelineEvent): Promise<void> {
    const file = this.app.vault.getFileByPath(record.path); if (!file) throw new Error('记录原文已不存在。');
    const raw = await this.app.vault.read(file);
    const entries = parseProgressEntries({ path: file.path, content: raw }, this.progressHeading);
    const entry = findProgressEntry(entries, { id: record.entryId, heading: record.heading, group: record.recordGroup, body: record.body, line: record.line });
    if (!entry) throw new Error('记录已移动或删除，请刷新后重试。');
    await this.app.workspace.getLeaf('tab').openFile(file, { eState: { line: entry.line } });
  }
  private researchSettings(): ResearchWorkbenchSettings { return { ...DEFAULT_SETTINGS, ...this.dataScope, templatePaths: this.templatePaths, captureDirectories: this.captureDirectories, progressHeading: this.progressHeading }; }
  getResearchRecords(projectPath?: string, problemPath?: string): ChangeSummary[] | undefined {
    if (!this.cachedFiles || this.dirtyPaths.size || this.refreshTask || this.disposed) return undefined;
    if (projectPath === this.projectPath && this.snapshot) return this.snapshot.records;
    return researchContextFromFiles(this.cachedFiles, this.researchSettings(), projectPath, problemPath).records;
  }
  private contextStore(): ResearchContextStore { return this.researchContext ??= new ResearchContextStore(this.app, () => this.researchSettings(), path => this.isTemplatePath(path)); }
  private async refreshResearch(path: string): Promise<void> {
    this.researchContext?.invalidate(path);
    try { await this.refreshAffected(path); } catch { new Notice('已保存；工作台刷新失败，请重新打开查看。'); }
  }
  private async editResearchAnchor(): Promise<void> {
    const path = this.projectPath, file = this.app.vault.getFileByPath(path); if (!file) throw new Error('项目原文已不存在。');
    const raw = await this.app.vault.read(file), fields = parseNote({ path, content: raw }).frontmatter;
    if (this.disposed) return;
    new ResearchAnchorModal(this.app, { research_question: typeof fields.research_question === 'string' ? fields.research_question : '', paper_claim: typeof fields.paper_claim === 'string' ? fields.paper_claim : '' }, async patch => {
      await writeResearchAnchor(this.app, path, sha256(raw), patch, this.researchSettings()); await this.refreshResearch(path);
    }).open();
  }
  private async editValidationPlan(path: string): Promise<void> {
    const file = this.app.vault.getFileByPath(path); if (!file) throw new Error('问题原文已不存在。');
    const raw = await this.app.vault.read(file); if (this.disposed) return;
    new ValidationPlanModal(this.app, readValidationPlan(raw), async plan => {
      await writeProblemPlan(this.app, path, sha256(raw), plan, this.researchSettings()); await this.refreshResearch(path);
    }).open();
  }
  private async supplementRecord(record: ChangeSummary): Promise<void> {
    const file = this.app.vault.getFileByPath(record.path); if (!file) throw new Error('记录原文已不存在。');
    const raw = await this.app.vault.read(file);
    const entry = findProgressEntry(parseProgressEntries({ path: record.path, content: raw }, this.progressHeading), { id: record.entryId, heading: record.heading, group: record.recordGroup, body: record.body }, true);
    if (!entry) throw new Error('记录已变化，请刷新后重试。'); if (this.disposed) return;
    const current = { ...record, body: entry.body, reasoning: entry.reasoning, date: entry.date, time: entry.time };
    new ResearchReasoningModal(this.app, current, async () => (await this.contextStore().load(this.projectPath)).records.filter(value => !(value.path === record.path && value.entryId === entry.id)), async reasoning => {
      const result = await writeRecordReasoning(this.app, entry, reasoning, this.researchSettings(), async () => (await this.contextStore().load()).records, new Date().toISOString());
      if (this.state.history) this.state.history.selectedKey = result.path + '#' + result.entry.blockId;
      await this.refreshResearch(result.path);
    }).open();
  }
  private async openNextSteps(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) throw new Error('问题原文已不存在。');
    const raw = await this.app.vault.read(file);
    const section = readNextSteps(parseNote({ path, content: raw }));
    const leaf = this.app.workspace.getLeaf('tab');
    if (section.line === undefined) await leaf.openFile(file);
    else await leaf.openFile(file, { eState: { line: section.line } });
  }
  private async openFile(path: string): Promise<void> { const file = this.app.vault.getAbstractFileByPath(path); if (file instanceof TFile) await this.app.workspace.getLeaf('tab').openFile(file); }
  private async toggleFocus(problemPath: string, currentlyFocused: boolean): Promise<void> {
    const projectPath = this.projectPath;
    const project = this.app.vault.getAbstractFileByPath(projectPath); if (!(project instanceof TFile)) return;
    try {
      const raw = await this.app.vault.read(project);
      await setProjectProblemFocus(this.app, projectPath, problemPath, !currentlyFocused, sha256(raw), this.cachedFiles ?? []);
      await this.refreshAffected(projectPath);
    } catch (error) { new Notice(String(error)); }
  }
  private async archive(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path); if (!(file instanceof TFile)) return;
    try { await archiveEntity(this.app, path, sha256(await this.app.vault.read(file))); await this.refresh(); } catch (error) { new Notice(String(error)); }
  }
  private showProjectContextMenu(path: string, event: MouseEvent): void {
    const file = this.app.vault.getAbstractFileByPath(path); if (!(file instanceof TFile)) return;
    const menu = new Menu();
    menu.addItem((item) => item.setTitle('打开项目笔记').setIcon('file-text').onClick(() => void this.openFile(path)));
    menu.addItem((item) => item.setTitle('归档项目').setIcon('archive').onClick(async () => { try { await archiveEntity(this.app, path, sha256(await this.app.vault.read(file))); await this.refresh(); } catch (error) { new Notice(String(error)); } }));
    menu.addItem((item) => item.setTitle('删除项目').setIcon('trash-2').setWarning(true).onClick(() => void this.confirmDeleteProject(file)));
    menu.showAtMouseEvent(event);
  }
  private async confirmDeleteProject(file: TFile): Promise<void> {
    const modal = new ConfirmationModal(this.app);
    modal.setContent(`确定删除项目“${file.basename}”吗？\n\n只删除项目文件，不删除关联的问题、任务或资料。`);
    modal.addButton((button) => button.setButtonText('删除项目').setWarning().onClick(async () => { try { await this.app.vault.adapter.remove(file.path); await this.refresh(); } catch (error) { new Notice(String(error)); } }));
    modal.addCancelButton('取消');
    modal.open();
  }
  private async editProblem(path: string): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path); if (!(file instanceof TFile)) return;
    try {
      const raw = await this.app.vault.read(file); if (this.disposed) return;
      const fm = parseNote({ path, content: raw }).frontmatter; const expectedHash = sha256(raw);
      const initial = { status: String(fm.status ?? ''), stage: String(fm.stage ?? ''), researchRole: String(fm.research_role ?? '') };
      new EditProblemModal(this.app, initial, async (result) => {
        const patch: Record<string, string> = {};
        for (const [key, field] of [['status', 'status'], ['stage', 'stage'], ['researchRole', 'research_role']] as const) {
          if (result[key] !== initial[key].trim()) patch[field] = result[key];
        }
        if (!Object.keys(patch).length) return;
        await writeFrontmatterWithExpectedHash(this.app, path, expectedHash, frontmatter => Object.assign(frontmatter, patch));
        await this.refreshAffected(path);
      }, { status: getPropertySuggestions(this.cachedFiles ?? [], 'problem', 'status'), stage: getPropertySuggestions(this.cachedFiles ?? [], 'problem', 'stage') }).open();
    } catch (error) { new Notice(String(error)); }
  }
  private async editGoals(): Promise<void> { if (!this.snapshot) return; const file = this.app.vault.getAbstractFileByPath(this.projectPath); if (!(file instanceof TFile)) return; new EditGoalsModal(this.app, { currentGate: this.snapshot.project.currentGate ?? '', nextMilestone: this.snapshot.project.nextMilestone ?? '' }, async (result) => { try { await writeFrontmatterWithExpectedHash(this.app, this.projectPath, sha256(await this.app.vault.read(file)), (frontmatter) => { frontmatter.current_gate = result.currentGate; frontmatter.next_milestone = result.nextMilestone; }); await this.refresh(); } catch (error) { new Notice(String(error)); } }).open(); }
  private async editTask(path: string): Promise<void> { const file = this.app.vault.getAbstractFileByPath(path); if (!(file instanceof TFile)) return; const cache = this.app.metadataCache.getFileCache(file)?.frontmatter ?? {}; new EditTaskModal(this.app, { status: String(cache.status ?? 'open'), priority: String(cache.priority ?? ''), due: String(cache.due ?? '') }, async (result) => { try { await updateTask(this.app, path, result, sha256(await this.app.vault.read(file))); await this.refresh(); } catch (error) { new Notice(String(error)); } }).open(); }
  private async associateProblem(): Promise<void> {
    const files = this.cachedFiles ?? []; const current = new Set(this.snapshot?.problems.map((problem) => problem.path) ?? []);
    const candidates = getUnassociatedProblemCandidates(files, current, this.dataScope.problemDirectories);
    const projectPath = this.projectPath;
    new AssociateProblemModal(this.app, candidates, async (problemPath, focus) => {
      const project = this.app.vault.getAbstractFileByPath(projectPath); if (!(project instanceof TFile)) throw new Error('项目笔记已不存在。');
      await linkExistingProblemToProject(this.app, projectPath, problemPath, { focus, expectedHash: sha256(await this.app.vault.read(project)), focusFiles: this.cachedFiles ?? [] });
      await this.refreshAffected(projectPath);
    }).open();
  }
  async openProjectWizard(): Promise<void> {
    try { this.requireDirectory('projectDirectories'); this.requireDirectory('problemDirectories'); } catch (error) { new Notice(String(error)); return; }
    new ProjectWizard(this.app, async (result: ProjectWizardResult) => {
      const created = await createProjectBundle(this.app, result, this.dataScope, this.templatePaths);
      this.projectPath = created.projectPath; this.state.projectPath = created.projectPath; await this.refresh(); await this.openFile(created.problemPath);
    }).open();
  }
  async createProblem(): Promise<void> { try { this.requireDirectory('problemDirectories'); } catch (error) { new Notice(String(error)); return; } new ProblemModal(this.app, async (result) => { if (!this.snapshot) return; const path = await createProblemForProject(this.app, this.projectPath, { title: result.title, question: result.question, status: 'inbox', stage: 'inbox', researchRole: 'mainline', focus: false }, this.dataScope, this.templatePaths, this.cachedFiles ?? []); await this.refresh(); await this.openFile(path); }).open(); }
  async createTask(): Promise<void> { let directory: string; try { directory = this.requireDirectory('taskDirectories'); } catch (error) { new Notice(String(error)); return; } new TaskModal(this.app, async (title) => { await createTaskEntry(this.app, { title, project: this.snapshot?.project.title ?? 'Project', projectPath: this.projectPath }, directory, this.templatePaths); await this.refresh(); }).open(); }
  async openGlobalInbox(): Promise<void> { this.navigate({ panel: 'inbox', inboxAssociation: null, inboxView: 'pending', inboxKind: 'all', query: '' }); }
  async captureExistingNote(): Promise<void> { await this.openCapture('reference', {}); }
  async createPending(): Promise<void> { await this.openCapture('new', {}); }
  private async transitionPending(path: string, status: InboxStatus): Promise<void> {
    const file = this.app.vault.getFileByPath(path); if (!file) return;
    try {
      const raw = await this.app.vault.read(file);
      await changeInboxState(this.app, path, sha256(raw), status); await this.refreshAffected(path);
    } catch (error) { new Notice(String(error)); this.renderCurrent(); }
  }
}
