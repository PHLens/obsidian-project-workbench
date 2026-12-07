import type { WorkbenchViewState } from '../model/view-state';

export interface WorkbenchLocation { state: WorkbenchViewState; scrollTop: number; }
const clone = (location: WorkbenchLocation): WorkbenchLocation => JSON.parse(JSON.stringify(location));
const route = (location: WorkbenchLocation) => JSON.stringify([location.state.projectPath, location.state.panel, location.state.inboxAssociation, location.state.writing]);

export class WorkbenchNavigation {
  private readonly past: WorkbenchLocation[] = [];
  private readonly future: WorkbenchLocation[] = [];
  get canGoBack(): boolean { return this.past.length > 0; }
  get canGoForward(): boolean { return this.future.length > 0; }
  back(): WorkbenchLocation | undefined { const value = this.past.at(-1); return value ? clone(value) : undefined; }
  forward(): WorkbenchLocation | undefined { const value = this.future.at(-1); return value ? clone(value) : undefined; }
  visit(current: WorkbenchLocation, next: WorkbenchLocation): boolean {
    if (route(current) === route(next)) return false;
    if (this.past.length && route(this.past.at(-1)!) === route(next)) { this.past.pop(); this.future.push(clone(current)); }
    else if (this.future.length && route(this.future.at(-1)!) === route(next)) { this.future.pop(); this.past.push(clone(current)); }
    else { this.past.push(clone(current)); this.future.length = 0; }
    if (this.past.length > 50) this.past.shift();
    if (this.future.length > 50) this.future.shift();
    return true;
  }
}

export function restoreWorkbenchLocation(value: unknown, fallback: WorkbenchLocation): WorkbenchLocation {
  const next = clone(fallback);
  if (!value || typeof value !== 'object') return next;
  const saved = value as Record<string, unknown>;
  for (const key of ['projectPath', 'query'] as const) if (typeof saved[key] === 'string') next.state[key] = saved[key];
  for (const key of ['fullText', 'includeArchived'] as const) if (typeof saved[key] === 'boolean') next.state[key] = saved[key];
  for (const key of ['expandedNextSteps', 'status', 'stage', 'researchRole', 'sources'] as const) if (Array.isArray(saved[key])) next.state[key] = saved[key].filter((item): item is string => typeof item === 'string');
  if (['workspace', 'goals', 'records', 'inbox', 'project-note', 'history', 'writing'].includes(String(saved.panel))) next.state.panel = saved.panel as WorkbenchViewState['panel'];
  next.state.writing = undefined;
  if (saved.writing && typeof saved.writing === 'object') {
    const writing = saved.writing as Record<string, unknown>;
    next.state.writing = {};
    if (typeof writing.selectedPath === 'string') next.state.writing.selectedPath = writing.selectedPath;
    if (['introduction', 'method', 'experiments'].includes(String(writing.section))) next.state.writing.section = writing.section as NonNullable<WorkbenchViewState['writing']>['section'];
  }
  if (saved.history && typeof saved.history === 'object') {
    const value = saved.history as Record<string, unknown>; const history: NonNullable<WorkbenchViewState['history']> = {};
    for (const key of ['selectedKey', 'problemPath'] as const) if (typeof value[key] === 'string') history[key] = value[key];
    if (typeof value.page === 'number' && Number.isFinite(value.page)) history.page = Math.max(0, Math.floor(value.page));
    if (typeof value.zoom === 'number' && Number.isFinite(value.zoom)) history.zoom = Math.max(0.8, Math.min(1.5, value.zoom));
    if (value.mode === 'graph' || value.mode === 'list') history.mode = value.mode;
    next.state.history = history;
  }
  if (saved.problemFilter === 'all' || saved.problemFilter === 'focus') next.state.problemFilter = saved.problemFilter;
  if (['comfortable', 'standard', 'compact'].includes(String(saved.density))) next.state.density = saved.density as WorkbenchViewState['density'];
  if (['pending', 'processed', 'all'].includes(String(saved.inboxView))) next.state.inboxView = saved.inboxView as WorkbenchViewState['inboxView'];
  if (['paper', 'idea', 'note', 'all'].includes(String(saved.inboxKind))) next.state.inboxKind = saved.inboxKind as WorkbenchViewState['inboxKind'];
  const association = saved.inboxAssociation as { kind?: unknown; path?: unknown } | null;
  if (association === null) next.state.inboxAssociation = null;
  else if (association && ['project', 'problem'].includes(String(association.kind)) && typeof association.path === 'string') next.state.inboxAssociation = { kind: association.kind as 'project' | 'problem', path: association.path };
  if (typeof saved.scrollTop === 'number' && Number.isFinite(saved.scrollTop)) next.scrollTop = Math.max(0, saved.scrollTop);
  return next;
}
