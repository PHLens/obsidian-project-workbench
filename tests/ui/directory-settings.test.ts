import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App, Plugin } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
import type { ResearchWorkbenchSettings } from '../../src/ui/settings-model';
vi.mock('obsidian', async () => import('../helpers/settings-dom'));
import { ResearchWorkbenchSettingTab } from '../../src/ui/settings';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';

afterEach(() => vi.unstubAllGlobals());
function setup(saveSettings = vi.fn(async () => {})) {
  const dom = setupDom();
  const settings = { ...DEFAULT_SETTINGS, projectDirectories: ['Projects'], problemDirectories: ['Problems'], taskDirectories: ['Tasks'], inputDirectories: ['Inputs'], recordDirectories: ['Records'], captureDirectories: { paper: [], idea: [], note: [] } } as ResearchWorkbenchSettings;
  const plugin = { settings, saveSettings: async (patch: Partial<ResearchWorkbenchSettings>) => { await saveSettings(); Object.assign(settings, patch); } } as unknown as Plugin & { settings: ResearchWorkbenchSettings; saveSettings(): Promise<void> };
  const tab = new ResearchWorkbenchSettingTab({} as App, plugin); dom.root.appendChild(tab.containerEl); tab.display();
  const change = (name: string, value: string) => { const input = dom.root.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!; input.value = value; input.dispatchEvent(new dom.browser.Event('input', { bubbles: true }) as unknown as Event); };
  const apply = () => Array.from(dom.root.querySelectorAll('button')).find(button => button.textContent === '应用目录设置')!.click();
  return { ...dom, settings, saveSettings, change, apply };
}

describe('directory settings', () => {
  it('keeps all directory edits as drafts and applies the group in one save', async () => {
    const test = setup();
    for (const label of ['项目目录', '问题目录', '任务目录', '资料默认目录', '进展记录目录']) test.change(label, '');
    test.change('论文保存目录', 'Library/Papers, Library/Reviews');
    test.change('想法保存目录', 'Ideas');
    test.change('实验目录', 'Lab, Trials');
    expect(test.settings.experimentDirectories).toEqual([]);
    expect(test.settings.projectDirectories).toEqual(['Projects']); expect(test.saveSettings).not.toHaveBeenCalled();
    test.apply(); await flushUi();
    expect(test.settings).toMatchObject({ projectDirectories: [], problemDirectories: [], taskDirectories: [], inputDirectories: [], recordDirectories: [], captureDirectories: { paper: ['Library/Papers', 'Library/Reviews'], idea: ['Ideas'], note: [] }, density: 'comfortable' });
    expect(test.saveSettings).toHaveBeenCalledTimes(1);
    expect(test.settings.experimentDirectories).toEqual(['Lab', 'Trials']);
  });
  it('retains invalid draft text and leaves every setting unapplied', async () => {
    const test = setup(); test.change('项目目录', 'NewProjects'); test.change('论文保存目录', '../Outside'); test.apply(); await flushUi();
    expect(test.saveSettings).not.toHaveBeenCalled(); expect(test.settings.projectDirectories).toEqual(['Projects']);
    expect(test.root.querySelector<HTMLInputElement>('input[aria-label="论文保存目录"]')?.value).toBe('../Outside');
    expect(test.root.querySelector('[role=alert]')?.textContent).toContain('论文保存目录');
    test.change('论文保存目录', 'Library/Papers'); test.apply(); await flushUi(); expect(test.settings.projectDirectories).toEqual(['NewProjects']);
  });
  it('rolls back a failed save and keeps directory drafts available for retry', async () => {
    const test = setup(vi.fn(async () => { throw new Error('Disk unavailable'); }));
    test.change('论文保存目录', 'Papers'); test.apply(); await flushUi();
    expect(test.settings.captureDirectories.paper).toEqual([]);
    expect(test.root.querySelector<HTMLInputElement>('input[aria-label="论文保存目录"]')?.value).toBe('Papers');
    expect(test.root.querySelector('[role=alert]')?.textContent).toContain('Disk unavailable');
  });
});
