import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App, WorkspaceLeaf } from 'obsidian';
import { parseNote } from '../../src/model/frontmatter';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { ResearchWorkbenchView } from '../../src/ui/workbench-view';
import { EditProblemModal } from '../../src/ui/modals/edit-problem-modal';

const project = '---\ntype: project\nproblems: ["[[Problems/Q.md]]"]\n---\n# P';
const problem = '---\ntype: problem\nstatus: active\nstage: inbox\nresearch_role: mainline\ncustom: kept\n---\n# Q\n\nBody';
const views: ResearchWorkbenchView[] = [];
afterEach(() => { views.splice(0).forEach(view => view.onunload()); vi.unstubAllGlobals(); });
const formInput = (label: string) => document.querySelector<HTMLInputElement | HTMLSelectElement>(`.modal-content [aria-label="${label}"]`)!;
const save = () => document.querySelector<HTMLButtonElement>('.modal-content button')!.click();

async function start(raw = problem, extra: Record<string, string> = {}) {
  const dom = setupDom();
  const test = interactiveVault({ 'Projects/P.md': project, 'Problems/Q.md': raw, ...extra });
  const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, { projectDirectories: ['Projects'], problemDirectories: ['Problems'] });
  views.push(view); await view.onOpen();
  const edit = async () => { document.querySelector<HTMLButtonElement>('.rw-problem-card button[aria-label="编辑"]')!.click(); await flushUi(); };
  return { ...dom, ...test, view, edit };
}

describe('independent problem properties', () => {
  it('offers native dropdowns with defaults and existing custom values for each field', async () => {
    const test = await start(problem, { 'Problems/Other.md': '---\ntype: problem\nstatus: investigating\nstage: synthesis\n---\n# Other' });
    await test.edit();
    const status = formInput('问题状态') as HTMLSelectElement; const stage = formInput('研究阶段') as HTMLSelectElement;
    expect(status.tagName).toBe('SELECT'); expect(stage.tagName).toBe('SELECT');
    expect(Array.from(status.options).map(option => option.value)).toEqual(expect.arrayContaining(['active', 'completed', 'investigating']));
    expect(Array.from(stage.options).map(option => option.value)).toEqual(expect.arrayContaining(['inbox', 'analysis', 'synthesis']));
    status.value = 'investigating'; stage.value = 'synthesis'; save(); await flushUi();
    expect(parseNote({ path: 'Problems/Q.md', content: test.contents.get('Problems/Q.md')! }).frontmatter).toMatchObject({ status: 'investigating', stage: 'synthesis', custom: 'kept' });
  });

  it('allows new custom values without treating them as predefined dropdown options', async () => {
    const test = await start(); await test.edit();
    const select = document.querySelector<HTMLSelectElement>('.modal-content select[aria-label="研究阶段"]'); expect(select).not.toBeNull();
    select!.value = Array.from(select!.options).find(option => option.textContent === '自定义…')!.value;
    select!.dispatchEvent(new test.browser.Event('change', { bubbles: true }) as unknown as Event);
    const custom = document.querySelector<HTMLInputElement>('input[aria-label="自定义研究阶段"]')!; custom.value = 'new-phase';
    save(); await flushUi();
    expect(parseNote({ path: 'Problems/Q.md', content: test.contents.get('Problems/Q.md')! }).frontmatter).toMatchObject({ status: 'active', stage: 'new-phase' });
  });
  it('visibly names both fields and updates lifecycle without changing research stage', async () => {
    const test = await start();
    const card = document.querySelector('.rw-problem-card')!;
    expect(card.textContent).toContain('问题状态');
    expect(card.textContent).toContain('研究阶段');
    card.querySelector<HTMLButtonElement>('[data-field=status]')!.click(); await flushUi();
    expect(document.querySelector('.rw-property-editor')?.textContent).toContain('问题状态');
    const input = document.querySelector<HTMLInputElement>('.rw-property-editor input')!; input.value = 'completed';
    input.dispatchEvent(new test.browser.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }) as unknown as Event);
    await flushUi(); await flushUi();
    expect(parseNote({ path: 'Problems/Q.md', content: test.contents.get('Problems/Q.md')! }).frontmatter).toMatchObject({ status: 'completed', stage: 'inbox', custom: 'kept' });
    expect(document.querySelector('.rw-problem-card [data-field=status]')?.textContent).toContain('completed');
    await test.edit();
    expect(formInput('问题状态').value).toBe('completed');
    expect(formInput('研究阶段').value).toBe('inbox');
  });

  it('initializes the full editor from current file content despite stale metadata', async () => {
    const test = await start();
    test.contents.set('Problems/Q.md', problem.replace('status: active', 'status: blocked'));
    await test.edit();
    expect(formInput('问题状态')?.value).toBe('blocked');
    expect(formInput('研究阶段').value).toBe('inbox');
  });

  it('labels each filter visibly and offers the saved independent custom values', async () => {
    const test = await start(problem.replace('status: active', 'status: investigating').replace('stage: inbox', 'stage: synthesis'));
    Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === '☷ 筛选')!.click();
    const panel = document.querySelector('.rw-filter-panel')!;
    expect(panel.textContent).toContain('问题状态'); expect(panel.textContent).toContain('研究阶段');
    const status = panel.querySelector<HTMLSelectElement>('[aria-label="问题状态筛选"]')!;
    const stage = panel.querySelector<HTMLSelectElement>('[aria-label="研究阶段筛选"]')!;
    expect(Array.from(status.options).map(option => option.value)).toContain('investigating');
    expect(Array.from(stage.options).map(option => option.value)).toContain('synthesis');
    status.value = 'investigating'; stage.value = 'synthesis';
    panel.querySelector<HTMLButtonElement>('button')!.click();
    expect(document.querySelector('.rw-problem-card')?.textContent).toContain('Q');
    expect(test.modify).not.toHaveBeenCalled();
  });

  it('leaves missing fields absent when saving a different field', async () => {
    const test = await start('---\ntype: problem\nstatus: active\n---\n# Q\n\nOriginal body');
    await test.edit(); formInput('问题状态').value = 'completed'; save(); await flushUi();
    const raw = test.contents.get('Problems/Q.md')!;
    expect(parseNote({ path: 'Problems/Q.md', content: raw }).frontmatter).toEqual({ type: 'problem', status: 'completed' });
    expect(raw).toContain('Original body'); expect(document.querySelector('.modal-content')).toBeNull();
  });

  it('retains the draft and external changes when the opening hash becomes stale', async () => {
    const test = await start(); await test.edit();
    formInput('问题状态').value = 'blocked';
    const external = problem + '\nExternal edit'; test.contents.set('Problems/Q.md', external);
    save(); await flushUi();
    expect(test.contents.get('Problems/Q.md')).toBe(external);
    expect(document.querySelector('.modal-content [role=alert]')?.textContent).toContain('冲突');
    expect(formInput('问题状态').value).toBe('blocked'); expect(test.modify).not.toHaveBeenCalled();
  });

  it('does not rewrite a note when no property changed', async () => {
    const test = await start(); await test.edit(); save(); await flushUi();
    expect(test.modify).not.toHaveBeenCalled(); expect(test.contents.get('Problems/Q.md')).toBe(problem);
    expect(document.querySelector('.modal-content')).toBeNull();
  });

  it('guards repeated submissions and dismissal until an in-flight edit finishes', async () => {
    setupDom(); let finish: () => void = () => {};
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const submit = vi.fn(() => pending);
    const modal = new EditProblemModal({} as App, { status: 'active', stage: 'inbox', researchRole: 'mainline' }, submit); modal.open();
    const button = document.querySelector<HTMLButtonElement>('.modal-content button')!;
    button.click(); button.click(); modal.close();
    expect(submit).toHaveBeenCalledTimes(1); expect(button.disabled).toBe(true);
    expect(document.querySelector('.modal-content')).not.toBeNull();
    finish(); await flushUi(); expect(document.querySelector('.modal-content')).toBeNull();
  });
});
