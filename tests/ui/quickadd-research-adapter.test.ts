import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { progressVault } from '../helpers/progress-vault';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';
import { ProgressController } from '../../src/ui/progress-controller';
import { parseProgressEntries } from '../../src/model/progress-markdown';

afterEach(() => vi.unstubAllGlobals());
function adapter() {
  const module = { exports: undefined as unknown };
  vm.runInNewContext(readFileSync('examples/quickadd-record-research.js', 'utf8'), { module });
  return module.exports as (params: unknown) => Promise<unknown>;
}
it('uses the native capture workflow for an existing QuickAdd selection and saves the shared record format', async () => {
  setupDom(); const test = progressVault({ 'Projects/P.md': '---\ntype: project\n---\n# P', 'Problems/Q.md': '---\ntype: problem\nproject: "[[Projects/P.md]]"\n---\n# Q' });
  Object.assign(test.app.workspace, { getActiveFile: () => test.files.get('Problems/Q.md') });
  const settings = { ...DEFAULT_SETTINGS, recordDirectories: ['Journal'], projectDirectories: ['Projects'], problemDirectories: ['Problems'] };
  const controller = new ProgressController(test.app, () => settings, async () => {}, () => new Date(2026, 10, 30, 14, 30));
  Object.assign(test.app, { plugins: { getPlugin: (id: string) => id === 'research-workbench' ? { recordResearch: controller.recordResearch.bind(controller) } : undefined } });
  const result = adapter()({ app: test.app, quickAddApi: { utility: { getSelection: () => 'An observation from the shortcut' } } }); await flushUi();
  expect(document.querySelector<HTMLTextAreaElement>('.rw-progress-modal [name=body]')?.value).toBe('An observation from the shortcut');
  document.querySelector<HTMLButtonElement>('.rw-progress-modal [data-action=save]')!.click(); await result;
  expect(parseProgressEntries({ path: 'Journal/2026-11-30.md', content: test.contents.get('Journal/2026-11-30.md')! })[0]).toMatchObject({ body: 'An observation from the shortcut', problemPath: 'Problems/Q.md', projectPath: 'Projects/P.md' });
  controller.dispose();
});
it('reports a missing native API without attempting a different writer', async () => {
  const test = progressVault();
  await expect(adapter()({ app: test.app })).rejects.toThrow('Project Workbench'); expect(test.create).not.toHaveBeenCalled(); expect(test.read).not.toHaveBeenCalled();
});
