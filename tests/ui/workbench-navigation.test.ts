import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceLeaf } from 'obsidian';
import { setupDom, flushUi } from '../helpers/dom';
vi.mock('obsidian', async () => import('../helpers/obsidian-dom'));
import { interactiveVault } from '../helpers/interactive-vault';
import { ResearchWorkbenchView } from '../../src/ui/workbench-view';

const project = '---\ntype: project\ntitle: Project P\nproblems: ["[[Problems/Q.md]]"]\n---\n# P';
const problem = '---\ntype: problem\nstatus: active\n---\n# Q';
const views: ResearchWorkbenchView[] = [];
afterEach(() => { views.splice(0).forEach(view => view.onunload()); vi.unstubAllGlobals(); });
const button = (label: string, root: ParentNode = document) => Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find(button => button.getAttribute('aria-label') === label || button.textContent?.trim() === label)!;
async function start() {
  const dom = setupDom(); const test = interactiveVault({ 'Projects/P.md': project, 'Projects/R.md': project.replace('Project P', 'Project R'), 'Problems/Q.md': problem, 'Inputs/A.md': '---\ntype: inbox\ntitle: Material A\nprojects: ["[[Projects/P.md]]"]\nproblems: ["[[Problems/Q.md]]"]\npending: true\n---\n# A' });
  const leaf = { app: test.app } as unknown as WorkspaceLeaf;
  const view = new ResearchWorkbenchView(leaf, { projectDirectories: ['Projects'], problemDirectories: ['Problems'], inputDirectories: ['Inputs'] });
  views.push(view); await view.onOpen(); return { ...dom, ...test, view, leaf };
}

describe('workbench page navigation', () => {
  it('returns from scoped material to the current project by clicking the title', async () => {
    const test = await start(); test.read.mockClear();
    button('查看资料', document.querySelector('.rw-problem-card')!).click();
    expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('inbox');
    expect(button('返回项目主页')).toBeDefined(); button('返回项目主页').click(); await flushUi();
    expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('workspace');
    expect(document.querySelector('.rw-project-title-line h1')?.textContent).toBe('Project P'); expect(test.read).not.toHaveBeenCalled();
  });

  it('restores the previous page, its search and scroll position, and supports forward navigation', async () => {
    const test = await start(); test.read.mockClear();
    const search = document.querySelector<HTMLInputElement>('.rw-search')!; search.value = 'Q'; search.dispatchEvent(new test.browser.Event('input', { bubbles: true }) as unknown as Event);
    test.view.contentEl.scrollTop = 120;
    button('查看资料', document.querySelector('.rw-problem-card')!).click();
    button('返回上一页').click(); await flushUi();
    expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('workspace');
    expect(document.querySelector<HTMLInputElement>('.rw-search')?.value).toBe('Q'); expect(test.view.contentEl.scrollTop).toBe(120);
    expect(button('返回上一页').disabled).toBe(true); expect(button('前进一页').disabled).toBe(false);
    button('前进一页').click(); await flushUi();
    expect(document.querySelector('.rw-inbox-association')?.textContent ?? document.querySelector('.rw-inbox-panel')?.textContent).toContain('Q');
    expect(test.read).not.toHaveBeenCalled();
  });

  it('clears forward history after navigating to a new panel and ignores duplicate visits', async () => {
    await start(); button('阶段目标', document.querySelector('.rw-sidebar')!).click(); button('返回上一页').click();
    button('进展记录', document.querySelector('.rw-sidebar')!).click();
    expect(button('前进一页').disabled).toBe(true);
    button('进展记录', document.querySelector('.rw-sidebar')!).click(); button('返回上一页').click();
    expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('workspace');
    expect(button('返回上一页').disabled).toBe(true);
  });

  it('opens a selected project home directly from the Inbox', async () => {
    await start(); button('收件箱').click();
    const choice = Array.from(document.querySelectorAll<HTMLButtonElement>('.rw-project-choice')).find(button => button.textContent?.includes('Project R'))!; choice.click(); await flushUi();
    expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('workspace');
    expect(document.querySelector('.rw-project-title-line h1')?.textContent).toBe('Project R');
    button('返回上一页').click(); expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('inbox');
  });

  it('passes navigations through Obsidian view state and restores a host history entry', async () => {
    const test = await start(); const original = test.view.getState(); const recorded: unknown[] = [];
    test.leaf.setViewState = vi.fn(async value => { const result = { history: false }; await test.view.setState(value.state, result); if (result.history) recorded.push(value.state); });
    button('收件箱').click(); await flushUi(); expect(recorded).toHaveLength(1);
    const result = { history: false }; await test.view.setState(original, result);
    expect(document.querySelector('.research-workbench')?.getAttribute('data-panel')).toBe('workspace');
    expect(button('前进一页').disabled).toBe(false);
  });

  it('keeps home and history controls usable before any project exists', async () => {
    setupDom(); const test = interactiveVault({}); const view = new ResearchWorkbenchView({ app: test.app } as unknown as WorkspaceLeaf, { inputDirectories: ['Inputs'] }); views.push(view); await view.onOpen();
    expect(button('返回上一页')?.disabled).toBe(true); button('收件箱').click(); button('返回项目主页').click(); await flushUi();
    expect(document.querySelector('.rw-empty-state')?.textContent).toContain('尚未选择项目'); expect(test.modify).not.toHaveBeenCalled();
  });
});

it('opens research history, restores its view state and offers a protected validation plan editor', async () => {
  const test = await start(); test.read.mockClear(); button('研究历程').click(); await flushUi();
  expect(document.querySelector('.rw-history-panel')).not.toBeNull();
  await test.view.setState({ ...test.view.getState(), history: { mode: 'list', zoom: 1.2, problemPath: 'Problems/Q.md' } }, { history: false });
  button('编辑验证计划').click(); await flushUi();
  const claim = document.querySelector<HTMLTextAreaElement>('.modal-content [name=claim]')!; claim.value = 'A proposed mechanism';
  document.querySelector<HTMLButtonElement>('.modal-content [data-action=save]')!.click(); await flushUi(); await flushUi();
  expect(test.contents.get('Problems/Q.md')).toContain('A proposed mechanism');
  button('返回项目主页').click(); button('返回上一页').click(); await flushUi();
  expect(test.view.getState().history).toMatchObject({ mode: 'list', zoom: 1.2, problemPath: 'Problems/Q.md' });
});
it('opens a problem validation plan directly from its workspace card', async () => {
  await start(); button('验证计划', document.querySelector('.rw-problem-card')!).click(); await flushUi();
  expect(document.querySelector<HTMLTextAreaElement>('.modal-content [name=claim]')).not.toBeNull();
  button('取消', document.querySelector('.modal-content')!).click();
});
