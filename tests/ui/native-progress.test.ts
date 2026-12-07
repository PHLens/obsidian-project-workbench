import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App, Command, PluginManifest, WorkspaceLeaf } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => ({ ...await import('../helpers/settings-dom'), Plugin: class {
  commands: Command[] = []; views = new Map<string, (leaf: WorkspaceLeaf) => unknown>();
  constructor(public app: App) {}
  async loadData() { return null; } async saveData(_value: unknown) {}
  registerView(type: string, factory: (leaf: WorkspaceLeaf) => unknown) { this.views.set(type, factory); }
  addSettingTab() {} addCommand(command: Command) { this.commands.push(command); }
} }));
import ResearchWorkbenchPlugin from '../../src/main';
import { ResearchWorkbenchView, VIEW_TYPE_RESEARCH_WORKBENCH } from '../../src/ui/workbench-view';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';
import { progressVault } from '../helpers/progress-vault';
import { parseProgressEntries } from '../../src/model/progress-markdown';

afterEach(() => vi.unstubAllGlobals());
async function start(extra: Record<string, string> = {}, configuration = { folder: 'Journal', template: '' }) {
  setupDom();
  const test = progressVault({ 'Projects/P.md': '---\ntype: project\nproblems: ["[[Problems/Q.md]]"]\n---\n# P', 'Problems/Q.md': '---\ntype: problem\nproject: "[[Projects/P.md]]"\n---\n# Q', ...extra }, configuration);
  const leaves: Array<{ view: ResearchWorkbenchView }> = [];
  Object.assign(test.app.workspace, { getLeavesOfType: () => leaves, getActiveFile: () => test.files.get('Problems/Q.md') });
  const plugin = new ResearchWorkbenchPlugin(test.app, {} as PluginManifest);
  plugin.loadData = async () => ({ ...DEFAULT_SETTINGS, projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] });
  await plugin.onload();
  const runtime = plugin as unknown as { commands: Command[]; views: Map<string, (leaf: WorkspaceLeaf) => ResearchWorkbenchView> };
  return { ...test, plugin, runtime, leaves };
}
const body = () => document.querySelector<HTMLTextAreaElement>('.rw-progress-modal [name=body]')!;
const save = () => document.querySelector<HTMLButtonElement>('.rw-progress-modal [data-action=save]')!.click();

describe('native Workbench research entry points', () => {
  it('registers an independent Record Research command that works without opening a workbench leaf', async () => {
    const test = await start();
    const command = test.runtime.commands.find(command => command.id === 'record-research'); expect(command).toBeDefined();
    command!.callback!(); await flushUi(); body().value = 'Saved through the native command'; save(); await flushUi(); await flushUi();
    const daily = [...test.contents.keys()].find(path => path.startsWith('Journal/'))!;
    expect(daily).toBeDefined(); expect(parseProgressEntries({ path: daily, content: test.contents.get(daily)! })[0].body).toBe('Saved through the native command');
    expect(test.leaves).toHaveLength(0); expect(test.openFile).not.toHaveBeenCalled();
  });
  it('opens the native form, reads the selected plan once and refreshes only the saved journal path', async () => {
    const test = await start(); const view = test.runtime.views.get(VIEW_TYPE_RESEARCH_WORKBENCH)!({ app: test.app } as unknown as WorkspaceLeaf); test.leaves.push({ view }); await view.onOpen(); test.read.mockClear();
    const record = view.contentEl.querySelector<HTMLButtonElement>('[data-action=record-progress]'); expect(record).not.toBeNull(); record!.click(); await flushUi();
    expect(document.querySelector<HTMLSelectElement>('.rw-progress-modal [name=problem]')?.value).toBe('Problems/Q.md'); body().value = 'A card observation'; save(); await flushUi(); await flushUi();
    const daily = [...test.contents.keys()].find(path => path.startsWith('Journal/'))!;
    expect(test.read.mock.calls.filter(([file]) => file.path === 'Problems/Q.md')).toHaveLength(1);
    expect(test.read.mock.calls.every(([file]) => file.path === daily || file.path === 'Problems/Q.md')).toBe(true);
    view.contentEl.querySelector<HTMLButtonElement>('.rw-sidebar [aria-label="进展记录"]')!.click();
    expect(view.contentEl.querySelector('.rw-records-panel')?.textContent).toContain('A card observation');
    const add = Array.from(view.contentEl.querySelectorAll<HTMLButtonElement>('.rw-records-panel button')).find(button => button.textContent === '＋ 记录进展'); expect(add).toBeDefined();
    view.onunload(); test.plugin.onunload();
  });
  it('excludes the configured daily template from scoped reads even when it is inside the journal directory', async () => {
    const test = await start({ 'Journal/template.md': '---\ntags: [broken\n---\n## Research' }, { folder: 'Journal', template: 'Journal/template.md' });
    const view = test.runtime.views.get(VIEW_TYPE_RESEARCH_WORKBENCH)!({ app: test.app } as unknown as WorkspaceLeaf); test.leaves.push({ view }); await view.onOpen();
    expect(test.read.mock.calls.some(([file]) => file.path === 'Journal/template.md')).toBe(false);
    expect(view.contentEl.querySelector('.rw-project-title-line h1')?.textContent).toBe('P'); view.onunload(); test.plugin.onunload();
  });
});

it('supplements legacy reasoning explicitly and continues through the shared native capture', async () => {
  const test = await start({ 'Journal/2026-11-29.md': '## Research\n\n### 10:00 · Existing\n\nOriginal observation [[Projects/P.md]].\n' });
  const view = test.runtime.views.get(VIEW_TYPE_RESEARCH_WORKBENCH)!({ app: test.app } as unknown as WorkspaceLeaf); test.leaves.push({ view }); await view.onOpen();
  view.contentEl.querySelector<HTMLButtonElement>('.rw-sidebar [data-panel=history]')!.click(); test.read.mockClear();
  const click = (text: string) => Array.from(view.contentEl.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === text)!.click();
  const originalKey = view.contentEl.querySelector<HTMLButtonElement>('[data-record-key]')!; originalKey.click(); expect(test.read).not.toHaveBeenCalled();
  expect(Array.from(view.contentEl.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === '从这里继续')?.disabled).toBe(true);
  click('补充推理'); await flushUi(); const why = document.querySelector<HTMLTextAreaElement>('.modal-content [name=why]')!; why.value = 'Explain the observation';
  document.querySelector<HTMLButtonElement>('.modal-content [data-action=save]')!.click(); await flushUi(); await flushUi();
  expect(document.querySelector('.modal-content')).toBeNull(); const entries = parseProgressEntries({ path: 'Journal/2026-11-29.md', content: test.contents.get('Journal/2026-11-29.md')! });
  expect(entries[0].body).toBe('Original observation [[Projects/P.md]].'); expect(entries[0].reasoning?.why).toBe('Explain the observation');
  click('从这里继续'); await flushUi(); expect(document.querySelector('.rw-progress-modal')).not.toBeNull(); body().value = 'Next observation'; save(); await flushUi(); await flushUi();
  const daily = [...test.contents.keys()].find(path => path.startsWith('Journal/') && path !== 'Journal/2026-11-29.md')!;
  expect(parseProgressEntries({ path: daily, content: test.contents.get(daily)! })[0].reasoning?.parents?.[0].entryId).toBe(entries[0].id);
  view.onunload(); test.plugin.onunload();
});
