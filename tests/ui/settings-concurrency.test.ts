import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App, PluginManifest } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => ({ ...await import('../helpers/settings-dom'), Plugin: class { constructor(public app: App) {} async saveData(_value: unknown) {} } }));
import ResearchWorkbenchPlugin from '../../src/main';
import { ResearchWorkbenchSettingTab } from '../../src/ui/settings';
import { DEFAULT_SETTINGS, type ResearchWorkbenchSettings } from '../../src/ui/settings-model';

afterEach(() => vi.unstubAllGlobals());
function setup() {
  const dom = setupDom();
  const plugin = new ResearchWorkbenchPlugin({ workspace: { getLeavesOfType: () => [] } } as unknown as App, {} as PluginManifest);
  plugin.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  const tab = new ResearchWorkbenchSettingTab(plugin.app, plugin); dom.root.appendChild(tab.containerEl); tab.display();
  const change = (name: string, value: string) => { const input = dom.root.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!; input.value = value; input.dispatchEvent(new dom.browser.Event('input', { bubbles: true }) as unknown as Event); };
  const apply = () => Array.from(dom.root.querySelectorAll('button')).find(button => button.textContent === '应用目录设置')!.click();
  return { ...dom, plugin, change, apply };
}

describe('serialized settings updates', () => {
  it('does not persist failed directory drafts through a concurrent template save', async () => {
    const test = setup(); let reject: (error: Error) => void = () => {};
    const first = new Promise<void>((_, fail) => { reject = fail; }); let disk: ResearchWorkbenchSettings | undefined;
    test.plugin.saveData = vi.fn().mockImplementationOnce(() => first).mockImplementation(async value => { disk = JSON.parse(JSON.stringify(value)); });
    test.change('论文保存目录', 'Papers'); test.apply(); await flushUi();
    test.change('论文模板', 'Templates/paper.md'); reject(new Error('Directory save failed')); await flushUi(); await flushUi();
    expect(disk?.captureDirectories.paper).toEqual([]);
    expect(disk?.templatePaths.paper).toBe('Templates/paper.md');
    expect(test.plugin.settings.captureDirectories.paper).toEqual([]);
    expect(test.root.querySelector('[role=alert]')?.textContent).toContain('Directory save failed');
    expect(test.root.querySelector<HTMLInputElement>('input[aria-label="论文保存目录"]')?.value).toBe('Papers');
  });

  it('merges queued successful updates without reverting an earlier directory save', async () => {
    const test = setup(); let finish: () => void = () => {};
    const first = new Promise<void>(resolve => { finish = resolve; }); let disk: ResearchWorkbenchSettings | undefined;
    let calls = 0;
    test.plugin.saveData = async value => { if (++calls === 1) await first; disk = JSON.parse(JSON.stringify(value)); };
    test.change('论文保存目录', 'Papers'); test.apply(); await flushUi();
    test.change('论文模板', 'Templates/paper.md'); finish(); await flushUi(); await flushUi();
    expect(disk?.captureDirectories.paper).toEqual(['Papers']); expect(disk?.templatePaths.paper).toBe('Templates/paper.md');
    expect(test.plugin.settings.captureDirectories.paper).toEqual(['Papers']); expect(test.plugin.settings.templatePaths.paper).toBe('Templates/paper.md');
  });

  it('preserves rapid edits to separate template fields while a save is pending', async () => {
    const test = setup(); let finish: () => void = () => {};
    const first = new Promise<void>(resolve => { finish = resolve; }); let disk: ResearchWorkbenchSettings | undefined;
    let calls = 0;
    test.plugin.saveData = async value => { if (++calls === 1) await first; disk = JSON.parse(JSON.stringify(value)); };
    test.change('论文模板', 'Templates/paper.md'); await flushUi();
    test.change('想法模板', 'Templates/idea.md'); finish(); await flushUi(); await flushUi();
    expect(disk?.templatePaths.paper).toBe('Templates/paper.md'); expect(disk?.templatePaths.idea).toBe('Templates/idea.md');
    expect(test.plugin.settings.templatePaths).toMatchObject({ paper: 'Templates/paper.md', idea: 'Templates/idea.md' });
  });
});
