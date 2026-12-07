import { describe, expect, it, vi } from 'vitest';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { progressVault } from '../helpers/progress-vault';
import { parseProgressEntries, type ProgressDraft } from '../../src/model/progress-markdown';
import { resolveDailyNotePlan } from '../../src/ui/daily-note-config';
import { saveProgressRecord } from '../../src/ui/progress-writes';

const now = new Date(2026, 10, 30, 14, 30);
const settings = { recordDirectories: ['Journal'], progressHeading: 'Research' };
const draft: ProgressDraft = { id: 'entry-one', date: '2026-11-30', time: '14:30', title: 'Result', body: 'Measured a result.', problem: { path: 'Problems/Q.md', title: 'Q' } };

describe('configured daily progress writes', () => {
  it('appends to an existing daily note atomically and preserves intervening editor text', async () => {
    const test = progressVault({ 'Journal/2026-11-30.md': '# Day\n\n## Research\n\n## Other\nKeep me.' });
    const plan = await resolveDailyNotePlan(test.app, settings, now);
    await test.app.vault.modify(test.files.get(plan.path)! as never, test.contents.get(plan.path)! + '\nNew editor text');
    await saveProgressRecord(test.app, plan, draft);
    expect(test.contents.get(plan.path)).toContain('New editor text'); expect(test.contents.get(plan.path)).toContain('Keep me.');
    expect(parseProgressEntries({ path: plan.path, content: test.contents.get(plan.path)! })).toHaveLength(1);
  });
  it('renders standard daily template variables and a nested configured filename', async () => {
    const test = progressVault({ 'Templates/daily.md': '# {{title}}\n\n{{date:YYYY-MM-DD}} {{time:HH:mm}}\n\n## Research\n\n## Other\nKeep' }, { folder: 'Journal', format: 'YYYY/MM/DD', template: 'Templates/daily' });
    const plan = await resolveDailyNotePlan(test.app, settings, now);
    expect(plan.path).toBe('Journal/2026/11/30.md');
    await saveProgressRecord(test.app, plan, draft);
    expect(test.contents.get(plan.path)).toContain('# 30\n\n2026-11-30 14:30');
    expect(test.contents.get(plan.path)).toContain('## Other\nKeep'); expect(test.folders.has('Journal/2026/11')).toBe(true);
  });
  it('uses the first record directory when daily configuration is unavailable', async () => {
    const test = progressVault(); test.config.clear();
    const plan = await resolveDailyNotePlan(test.app, { recordDirectories: ['Journal', 'Other'] }, now);
    expect(plan.path).toBe('Journal/2026-11-30.md'); await saveProgressRecord(test.app, plan, draft);
    expect(test.contents.get(plan.path)).toContain('# 2026-11-30');
  });
  it.each([{ folder: '../Outside' }, { folder: '/Journal' }, { folder: 'Outside' }, { folder: 'Journal', format: '[../outside]' }, { folder: '.obsidian-desktop' }])('rejects unsafe or unconfigured daily destinations: %j', async configuration => {
    const test = progressVault({}, configuration);
    await expect(resolveDailyNotePlan(test.app, settings, now)).rejects.toThrow(); expect(test.create).not.toHaveBeenCalled();
  });
  it('executes the configured Templater daily template without a QuickAdd plugin', async () => {
    const test = progressVault({ 'Templates/daily.md': '# <% tp.file.title %>\n\n## Research' }, { folder: 'Journal', template: 'Templates/daily.md' });
    Object.assign(test.app, { plugins: { getPlugin: (id: string) => id === 'templater-obsidian' ? { templater: { create_new_note_from_template: async (_template: unknown, folder: string | { path: string }, filename: string) => test.app.vault.create((typeof folder === 'string' ? folder : folder.path) + '/' + filename + '.md', '# ' + filename + '\n\nDate {{date}}\n\n## Research\n\n## Other\nRendered') } } : undefined } });
    const plan = await resolveDailyNotePlan(test.app, settings, now); await saveProgressRecord(test.app, plan, draft);
    expect(test.contents.get(plan.path)).toContain('## Other\nRendered'); expect(test.contents.get(plan.path)).toContain('Measured a result.');
    expect(test.contents.get(plan.path)).toContain('Date 2026-11-30');
  });
  it('rejects invalid template YAML before creating a daily note', async () => {
    const test = progressVault({ 'Templates/daily.md': '---\ntags: [broken\n---\n# {{title}}' }, { folder: 'Journal', template: 'Templates/daily.md' });
    const plan = await resolveDailyNotePlan(test.app, settings, now);
    await expect(saveProgressRecord(test.app, plan, draft)).rejects.toThrow('YAML'); expect(test.create).not.toHaveBeenCalled();
  });
  it('keeps records unwritten when template execution fails', async () => {
    const test = progressVault({ 'Templates/daily.md': '<% throw new Error("Failed") %>' }, { folder: 'Journal', template: 'Templates/daily.md' });
    Object.assign(test.app, { plugins: { getPlugin: () => ({ templater: { create_new_note_from_template: async () => { throw new Error('Failed'); } } }) } });
    const plan = await resolveDailyNotePlan(test.app, settings, now);
    await expect(saveProgressRecord(test.app, plan, draft)).rejects.toThrow(); expect(test.contents.has(plan.path)).toBe(false);
  });
  it('serializes competing creates and makes a retried committed record idempotent', async () => {
    const test = progressVault(); const plan = await resolveDailyNotePlan(test.app, settings, now);
    await Promise.all([saveProgressRecord(test.app, plan, draft), saveProgressRecord(test.app, plan, { ...draft, id: 'entry-two', body: 'Second' })]);
    await saveProgressRecord(test.app, plan, draft);
    expect(test.create).toHaveBeenCalledTimes(1);
    expect(parseProgressEntries({ path: plan.path, content: test.contents.get(plan.path)! })).toHaveLength(2);
  });
  it('preserves a new daily file if an editor changes it before a failed append', async () => {
    const test = progressVault(); const plan = await resolveDailyNotePlan(test.app, settings, now);
    test.app.vault.process = async file => { await test.app.vault.modify(file, '# User edit'); throw new Error('Append failed'); };
    await expect(saveProgressRecord(test.app, plan, draft)).rejects.toThrow('Append failed');
    expect(test.contents.get(plan.path)).toBe('# User edit');
  });
});
