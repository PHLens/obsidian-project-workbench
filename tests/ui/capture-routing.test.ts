import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { parseNote } from '../../src/model/frontmatter';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { ResearchWorkbenchView } from '../../src/ui/workbench-view';

const roots = ['Library/Papers', 'Library/Reviews', 'Ideas', 'Notes'];
const captureDirectories = { paper: ['Library/Papers', 'Library/Reviews'], idea: ['Ideas'], note: ['Notes'] };
const views: ResearchWorkbenchView[] = [];
afterEach(() => { views.splice(0).forEach(view => view.onunload()); vi.useRealTimers(); vi.unstubAllGlobals(); });
const field = <T extends HTMLElement>(name: string) => document.querySelector<T>(`.modal-content [name="${name}"]`)!;
const save = () => document.querySelector<HTMLButtonElement>('.modal-content [data-action=save]')!.click();

async function start(initial: Record<string, string> = {}, directories = roots, configured = captureDirectories, fallback: string[] = []) {
  const dom = setupDom(); const test = interactiveVault(initial, directories);
  const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, { captureDirectories: configured, inputDirectories: fallback });
  views.push(view); await view.onOpen();
  const change = (name: string, value: string) => { const input = field<HTMLInputElement | HTMLSelectElement>(name); input.value = value; input.dispatchEvent(new dom.browser.Event('change', { bubbles: true }) as unknown as Event); };
  return { ...dom, ...test, view, change };
}

describe('capture destination flows', () => {
  it.each(['native', 'templater'])('creates in the selected per-kind destination through %s with content and collision safety', async engine => {
    const original = '# Existing paper';
    const test = await start({ 'Library/Reviews/Paper.md': original, 'Templates/review.md': engine === 'native' ? '# {{title}}\n\n## Summary' : '# <% tp.file.title %>\n\n## Summary' }, roots, { ...captureDirectories, idea: [], note: [] });
    if (engine === 'templater') Object.assign(test.app, { plugins: { getPlugin: () => ({ templater: {
      create_new_note_from_template: async (_template: unknown, folder: string | { path: string }, filename: string) => test.app.vault.create((typeof folder === 'string' ? folder : folder.path) + '/' + filename + '.md', '# ' + filename + '\n\n## Summary'),
    } }) } });
    test.view.setTemplatePaths({ paper: 'Templates/review.md' }); await test.view.createPending();
    expect(field<HTMLSelectElement>('kind')?.value).toBe('paper');
    expect(field<HTMLSelectElement>('directory').value).toBe('Library/Papers');
    test.change('directory', 'Library/Reviews'); field<HTMLInputElement>('title').value = 'Paper'; field<HTMLTextAreaElement>('content').value = 'Initial notes\n\n- Reproduce results'; field<HTMLInputElement>('source').value = 'https://example.org/paper';
    save(); await flushUi(); await flushUi();
    const path = 'Library/Reviews/Paper (2).md'; const raw = test.contents.get(path)!;
    expect(raw).toBeDefined(); expect(raw.split('Initial notes')).toHaveLength(2);
    expect(parseNote({ path, content: raw }).frontmatter).toMatchObject({ input_kind: 'paper', source: 'https://example.org/paper', pending: true });
    expect(test.contents.get('Library/Reviews/Paper.md')).toBe(original);
    await test.view.openGlobalInbox(); expect(document.querySelector('.rw-inbox-panel')?.textContent).toContain('Paper');
  });

  it('updates kind destinations without clearing draft text or associations', async () => {
    const test = await start({ 'Projects/P.md': '---\ntype: project\n---\n# P', 'Problems/Q.md': '---\ntype: problem\n---\n# Q' }, [...roots, 'Projects', 'Problems']);
    test.view.setDataScope({ projectDirectories: ['Projects'], problemDirectories: ['Problems'], captureDirectories }); await test.view.refresh();
    await test.view.createPending();
    field<HTMLInputElement>('title').value = 'Draft'; field<HTMLTextAreaElement>('content').value = 'Keep details'; field<HTMLInputElement>('source').value = 'https://example.org';
    document.querySelector<HTMLInputElement>('.rw-association-picker input[type=checkbox]')!.click();
    test.change('kind', 'paper'); expect(field<HTMLSelectElement>('directory').value).toBe('Library/Papers');
    expect(field<HTMLInputElement>('title').value).toBe('Draft'); expect(field<HTMLTextAreaElement>('content').value).toBe('Keep details');
    save(); await flushUi();
    const raw = test.contents.get('Library/Papers/Draft.md')!;
    expect(parseNote({ path: 'Library/Papers/Draft.md', content: raw }).frontmatter).toMatchObject({ projects: ['[[Projects/P.md]]'], source: 'https://example.org' });
    expect(raw).toContain('Keep details');
  });

  it('blocks a removed destination and refreshes choices while keeping the draft', async () => {
    const test = await start(); await test.view.createPending();
    field<HTMLInputElement>('title').value = 'Keep me'; field<HTMLTextAreaElement>('content').value = 'Keep notes';
    test.view.setDataScope({ captureDirectories: { ...captureDirectories, idea: ['Notes'] } });
    save(); await flushUi();
    expect(test.create).not.toHaveBeenCalled(); expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('目录');
    expect(field<HTMLInputElement>('title').value).toBe('Keep me'); expect(field<HTMLTextAreaElement>('content').value).toBe('Keep notes');
    expect(Array.from(field<HTMLSelectElement>('directory').options).map(option => option.value)).toContain('Notes');
    test.change('directory', 'Notes'); save(); await flushUi(); expect(test.contents.has('Notes/Keep me.md')).toBe(true);
  });

  it('uses legacy fallback and preserves a selected directory shared by the next kind', async () => {
    const test = await start({}, roots, { paper: ['Library/Papers', 'Notes'], idea: ['Ideas'], note: [] }, ['Notes', 'Library/Reviews']);
    await test.view.createPending(); test.change('kind', 'note');
    expect(Array.from(field<HTMLSelectElement>('directory').options).map(option => option.value)).toEqual(['Notes', 'Library/Reviews']);
    test.change('kind', 'paper'); expect(field<HTMLSelectElement>('directory').value).toBe('Notes');
    field<HTMLInputElement>('title').value = 'Shared'; save(); await flushUi();
    expect(test.contents.has('Notes/Shared.md')).toBe(true);
  });

  it('keeps the form usable when the selected kind has no configured destination', async () => {
    const test = await start({}, roots, { paper: ['Library/Papers'], idea: [], note: [] }); await test.view.createPending();
    expect(field<HTMLSelectElement>('kind').value).toBe('paper');
    field<HTMLInputElement>('title').value = 'Draft'; field<HTMLTextAreaElement>('content').value = 'Preserve';
    test.change('kind', 'note'); save(); await flushUi();
    expect(test.create).not.toHaveBeenCalled(); expect(field<HTMLInputElement>('title').value).toBe('Draft');
    expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('保存目录');
    test.change('kind', 'paper'); save(); await flushUi(); expect(test.contents.get('Library/Papers/Draft.md')).toContain('Preserve');
  });

  it.each(['missing', 'file'])('retains the capture for a %s destination', async scenario => {
    const test = await start(scenario === 'file' ? { Ideas: 'A file' } : {}, []); await test.view.createPending();
    field<HTMLInputElement>('title').value = 'Draft'; save(); await flushUi();
    expect(test.create).not.toHaveBeenCalled(); expect(field<HTMLInputElement>('title').value).toBe('Draft');
    expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('目录');
  });

  it('references an existing note in the configured note directory without reading the source', async () => {
    const original = '# Source'; const test = await start({ 'Unwatched/Source.md': original }); await test.view.captureExistingNote();
    expect(field<HTMLSelectElement>('directory')?.value).toBe('Notes');
    document.querySelector<HTMLButtonElement>('.rw-note-result')!.click(); save(); await flushUi();
    expect(parseNote({ path: 'Notes/Source.md', content: test.contents.get('Notes/Source.md')! }).frontmatter.source).toBe('[[Unwatched/Source.md]]');
    expect(test.contents.get('Unwatched/Source.md')).toBe(original);
    expect(test.read.mock.calls.some(([file]) => file.path === 'Unwatched/Source.md')).toBe(false);
  });

  it('indexes and watches all configured capture roots and excludes unrelated notes and templates', async () => {
    const material = (title: string) => '---\ntype: inbox\ninput_kind: paper\npending: true\ntitle: ' + title + '\n---\n# ' + title;
    const test = await start({ 'Library/Papers/A.md': material('Alpha'), 'Library/Reviews/B.md': material('Beta'), 'Ideas/C.md': material('Gamma'), 'Notes/D.md': material('Delta'), 'Unwatched/E.md': material('Outside'), 'Library/Papers/template.md': material('Template') });
    test.view.setTemplatePaths({ paper: 'Library/Papers/template.md' }); await test.view.refresh(); await test.view.openGlobalInbox();
    const panel = document.querySelector('.rw-inbox-panel')!;
    for (const title of ['Alpha', 'Beta', 'Gamma', 'Delta']) expect(panel.textContent).toContain(title);
    expect(panel.textContent).not.toContain('Outside'); expect(panel.textContent).not.toContain('Template');
    test.read.mockClear(); vi.useFakeTimers();
    test.handlers.get('modify')!(test.files.get('Unwatched/E.md')!); test.handlers.get('modify')!(test.files.get('Library/Papers/template.md')!); await vi.advanceTimersByTimeAsync(1000);
    expect(test.read).not.toHaveBeenCalled();
    test.handlers.get('modify')!(test.files.get('Library/Reviews/B.md')!); await vi.advanceTimersByTimeAsync(1000);
    expect(test.read.mock.calls.map(([file]) => file.path)).toEqual(['Library/Reviews/B.md']);
  });

  it('updates destination defaults on reorder without rereading or redrawing notes', async () => {
    const test = await start({ 'Library/Papers/P.md': '---\ntype: inbox\npending: true\n---\n# P' });
    const root = test.view.contentEl.firstElementChild; test.read.mockClear();
    test.view.setDataScope({ captureDirectories: { ...captureDirectories, paper: ['Library/Reviews', 'Library/Papers'] } }); await flushUi();
    expect(test.read).not.toHaveBeenCalled(); expect(test.view.contentEl.firstElementChild).toBe(root);
    await test.view.createPending(); test.change('kind', 'paper'); expect(field<HTMLSelectElement>('directory').value).toBe('Library/Reviews');
  });
});
