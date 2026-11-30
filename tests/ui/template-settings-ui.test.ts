import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App, Plugin } from 'obsidian';
import type { ResearchWorkbenchSettings } from '../../src/ui/settings-model';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/settings-dom'));
import { ResearchWorkbenchSettingTab } from '../../src/ui/settings';

afterEach(() => vi.unstubAllGlobals());
describe('template path settings', () => {
  it('shows six template fields and saves normalized paths without applying directory drafts', async () => {
    const { root, browser } = setupDom();
    const settings = { ...DEFAULT_SETTINGS, projectDirectories: ['Projects'], templatePaths: { ...DEFAULT_SETTINGS.templatePaths } };
    const saveSettings = vi.fn(async (patch: Partial<ResearchWorkbenchSettings>) => { Object.assign(settings, patch); });
    const tab = new ResearchWorkbenchSettingTab({} as App, { settings, saveSettings } as unknown as Plugin & { settings: ResearchWorkbenchSettings; saveSettings(): Promise<void> });
    root.appendChild(tab.containerEl); tab.display();
    expect(root.textContent).toContain('Templates');
    for (const label of ['项目模板', '问题模板', '任务模板', '论文模板', '想法模板', '笔记模板']) expect(root.querySelector(`input[aria-label="${label}"]`)).not.toBeNull();
    const draft = root.querySelector<HTMLInputElement>('input[aria-label="项目目录"]')!; draft.value = 'DraftProjects'; draft.dispatchEvent(new browser.Event('input') as unknown as Event);
    const template = root.querySelector<HTMLInputElement>('input[aria-label="项目模板"]')!; template.value = ' Templates/project.md '; template.dispatchEvent(new browser.Event('input') as unknown as Event); await flushUi();
    expect(settings.templatePaths.project).toBe('Templates/project.md');
    expect(settings.projectDirectories).toEqual(['Projects']);
    expect(saveSettings).toHaveBeenCalledTimes(1);
  });
});
