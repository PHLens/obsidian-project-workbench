import type { WritingSection } from './writing-types';
import type { InboxAssociation, InboxView, InputKind } from './inbox';
export type WorkbenchPanel = 'workspace' | 'goals' | 'records' | 'inbox' | 'project-note' | 'history' | 'writing';
export interface ResearchHistoryState { selectedKey?: string; page?: number; zoom?: number; mode?: 'graph' | 'list'; problemPath?: string; }
export type WorkbenchDensity = 'comfortable' | 'standard' | 'compact';

export interface WorkbenchViewState {
  history?: ResearchHistoryState;
  writing?: { selectedPath?: string; section?: WritingSection };
  projectPath: string;
  panel: WorkbenchPanel;
  query: string;
  fullText: boolean;
  problemFilter: 'all' | 'focus';
  expandedNextSteps: string[];
  status: string[];
  stage: string[];
  researchRole: string[];
  sources: string[];
  includeArchived: boolean;
  density: WorkbenchDensity;
  inboxView: InboxView;
  inboxKind: InputKind | 'all';
  inboxAssociation: InboxAssociation | null;
}

export const DEFAULT_WORKBENCH_STATE: Omit<WorkbenchViewState, 'projectPath'> = {
  panel: 'workspace', query: '', fullText: false, problemFilter: 'all', expandedNextSteps: [], status: [], stage: [],
  researchRole: [], sources: [], includeArchived: false, density: 'comfortable',
  inboxView: 'pending', inboxKind: 'all', inboxAssociation: null,
};
