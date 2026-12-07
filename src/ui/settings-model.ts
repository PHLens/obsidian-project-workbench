import type { WorkbenchDensity } from '../model/view-state';
import { DEFAULT_DATA_SCOPE } from '../model/data-scope';
import { normalizeColumnPreferences, type ColumnPreferences } from './column-layout';
import { DEFAULT_TEMPLATE_PATHS, type TemplatePaths } from './template-renderer';
import { normalizeCaptureDirectories, type CaptureDirectories } from '../model/capture-directories';
export type { WorkbenchDataScope } from '../model/data-scope';
export { DEFAULT_DATA_SCOPE, normalizeDirectoryList, isPathInDirectories } from '../model/data-scope';
export interface ResearchWorkbenchSettings { progressHeading: string; density: WorkbenchDensity; accentMode: 'theme' | 'indigo'; tagMode: 'full' | 'compact' | 'icon'; rightRail: 'fixed' | 'collapsible' | 'stacked'; iconStyle: 'linear' | 'solid'; columnLayout: ColumnPreferences; templatePaths: TemplatePaths; captureDirectories: CaptureDirectories; projectDirectories: string[]; problemDirectories: string[]; taskDirectories: string[]; inputDirectories: string[]; recordDirectories: string[]; writingDirectories: string[]; }
export type SettingsPatch = Omit<Partial<ResearchWorkbenchSettings>, 'templatePaths'> & { templatePaths?: Partial<TemplatePaths> };
export const DEFAULT_SETTINGS: ResearchWorkbenchSettings = { progressHeading: 'Research', density: 'comfortable', accentMode: 'theme', rightRail: 'fixed', tagMode: 'full', iconStyle: 'linear', columnLayout: normalizeColumnPreferences(), templatePaths: DEFAULT_TEMPLATE_PATHS, captureDirectories: normalizeCaptureDirectories(undefined), ...DEFAULT_DATA_SCOPE };
