import { Plugin } from 'obsidian';
import { ResearchWorkbenchView, VIEW_TYPE_RESEARCH_WORKBENCH } from './ui/workbench-view';
import { DEFAULT_SETTINGS, ResearchWorkbenchSettingTab } from './ui/settings';
import type { ResearchWorkbenchSettings, SettingsPatch } from './ui/settings-model';
import { normalizeColumnPreferences, type ColumnPreferences } from './ui/column-layout';
import { normalizeTemplatePaths } from './ui/template-renderer';
import { normalizeCaptureDirectories } from './model/capture-directories';

export default class ResearchWorkbenchPlugin extends Plugin {
  settings: ResearchWorkbenchSettings = { ...DEFAULT_SETTINGS };
  private settingsWrite: Promise<void> = Promise.resolve();
  async onload(): Promise<void> {
    const loaded = await this.loadData() ?? {};
    this.settings = { ...DEFAULT_SETTINGS, ...loaded, columnLayout: normalizeColumnPreferences(loaded.columnLayout), templatePaths: normalizeTemplatePaths(loaded.templatePaths), captureDirectories: normalizeCaptureDirectories(loaded.captureDirectories) };
    this.registerView(VIEW_TYPE_RESEARCH_WORKBENCH, (leaf) => new ResearchWorkbenchView(leaf, this.settings, { preferences: this.settings.columnLayout, templatePaths: this.settings.templatePaths, save: value => this.saveColumnPreferences(value) }));
    this.addSettingTab(new ResearchWorkbenchSettingTab(this.app, this));
    this.addCommand({ id: 'open-workbench', name: 'Open workbench', callback: () => void this.activate() });
    this.addCommand({ id: 'create-project', name: 'Create project', callback: () => void this.withView((view) => view.openProjectWizard()) });
    this.addCommand({ id: 'create-problem', name: 'Create problem', callback: () => void this.withView((view) => view.createProblem()) });
    this.addCommand({ id: 'create-task', name: 'Create task', callback: () => void this.withView((view) => view.createTask()) });
    this.addCommand({ id: 'record-idea', name: 'Record idea', callback: () => void this.withView((view) => view.createPending()) });
    this.addCommand({ id: 'open-inbox', name: 'Open inbox', callback: () => void this.withView((view) => view.openGlobalInbox()) });
    this.addCommand({ id: 'reference-note', name: 'Add existing note to inbox', callback: () => void this.withView((view) => view.captureExistingNote()) });
  }
  saveSettings(patch: SettingsPatch = {}): Promise<void> {
    const changes: SettingsPatch = JSON.parse(JSON.stringify(patch));
    this.settingsWrite = this.settingsWrite.catch(() => {}).then(async () => {
      const next = { ...this.settings, ...changes, templatePaths: normalizeTemplatePaths({ ...this.settings.templatePaths, ...changes.templatePaths }) };
      await this.saveData(next);
      this.settings = next;
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) {
        if (changes.templatePaths) leaf.view.setTemplatePaths(next.templatePaths);
        if (['projectDirectories', 'problemDirectories', 'taskDirectories', 'inputDirectories', 'recordDirectories', 'captureDirectories'].some(key => key in changes)) leaf.view.setDataScope(next);
        if (changes.columnLayout) leaf.view.setColumnPreferences(next.columnLayout);
      }
    });
    return this.settingsWrite;
  }
  async saveColumnPreferences(value: ColumnPreferences): Promise<void> {
    const preferences = normalizeColumnPreferences(value);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)) if (leaf.view instanceof ResearchWorkbenchView) leaf.view.setColumnPreferences(preferences);
    await this.saveSettings({ columnLayout: preferences });
  }
  private async withView(action: (view: ResearchWorkbenchView) => Promise<void> | void): Promise<void> { await this.activate(); const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)[0]; if (leaf?.view instanceof ResearchWorkbenchView) await action(leaf.view); }
  private async activate(): Promise<void> { const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_RESEARCH_WORKBENCH)[0] ?? this.app.workspace.getLeaf(true); await leaf.setViewState({ type: VIEW_TYPE_RESEARCH_WORKBENCH, active: true }); this.app.workspace.revealLeaf(leaf); }
}
