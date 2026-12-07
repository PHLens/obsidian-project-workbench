import { afterEach, expect, it, vi } from 'vitest';
import { setupDom, flushUi } from '../helpers/dom';
import { renderResearchHistoryPanel } from '../../src/ui/panels/research-history-panel';
import type { ChangeSummary, ProjectSnapshot } from '../../src/model/types';
import { restoreWorkbenchLocation } from '../../src/ui/workbench-navigation';
import { DEFAULT_WORKBENCH_STATE } from '../../src/model/view-state';
const record = (index: number, extra: Partial<ChangeSummary> = {}): ChangeSummary => ({ path: 'Journal/2026-11-30.md', title: 'Round ' + index, date: '2026-11-30', time: String(index).padStart(2, '0') + ':00', entryId: 'round-' + index, blockId: 'wb-progress-round-' + index, body: 'Observation ' + index, source: { path: 'Journal/2026-11-30.md', kind: 'record' }, ...extra });
const snapshot = (records: ChangeSummary[]) => ({ project: { title: 'P', path: 'Projects/P.md', researchQuestion: 'Why does it work?', paperClaim: 'A tentative claim' }, problems: [], records } as unknown as ProjectSnapshot);
const button = (text: string) => Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === text)!;
afterEach(() => vi.unstubAllGlobals());
it('shows explicit edges and full selected reasoning without inventing links for legacy records', () => {
  const { root } = setupDom(); const source = vi.fn(); const supplement = vi.fn(); const continued = vi.fn();
  const parent = record(1); const long = 'Complete interpretation. '.repeat(50);
  const child = record(2, { reasoning: { why: 'Test a mechanism', method: 'Use a control', interpretation: long, next: 'Test B', parents: [{ path: parent.path, entryId: parent.entryId!, blockId: parent.blockId! }], linkReason: 'The mechanism was unclear.' }, reasoningUpdatedAt: '2026-11-30T10:00Z', reasoningRevisions: [{ at: '2026-11-29', reasoning: { interpretation: 'Old interpretation' } }] });
  const dispose = renderResearchHistoryPanel(root, snapshot([parent, child, record(3, { entryId: undefined, blockId: undefined })]), {}, { openRecord: source, supplementRecord: supplement, continueRecord: continued });
  expect(root.querySelectorAll('[data-history-edge]')).toHaveLength(1);
  root.querySelector<HTMLButtonElement>('[data-record-key="Journal/2026-11-30.md#wb-progress-round-2"]')!.click();
  expect(root.querySelector('.rw-history-details')?.textContent).toContain(long); expect(root.querySelector('.rw-history-details')?.textContent).toContain('The mechanism was unclear.'); expect(root.textContent).toContain('Old interpretation');
  button('原文 / 修改').click(); expect(source).toHaveBeenCalledWith(child); button('补充推理').click(); expect(supplement).toHaveBeenCalledWith(child); button('从这里继续').click(); expect(continued).toHaveBeenCalledWith(child);
  root.querySelector<HTMLButtonElement>('[data-legacy=true]')!.click(); expect(button('从这里继续').disabled).toBe(true); expect(root.querySelector('.rw-history-details')?.textContent).toContain('待补充'); dispose();
});
it('bounds graph pages, navigates cross-page parents, preserves list/zoom and disposes observers', async () => {
  const { root } = setupDom(); const disconnected = vi.fn(); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = disconnected; });
  const records = Array.from({ length: 45 }, (_, index) => record(index)); const parent = records[0]; records[44].reasoning = { parents: [{ path: '2026-11-30.md', entryId: parent.entryId!, blockId: parent.blockId!, title: 'First round' }] };
  const state: Record<string, unknown> = {}; const dispose = renderResearchHistoryPanel(root, snapshot(records), state, {});
  expect(root.querySelectorAll('[data-record-key]')).toHaveLength(40); button('放大').click(); expect(state.zoom).toBeGreaterThan(1);
  button('First round').click(); expect(root.querySelectorAll('[data-record-key]')).toHaveLength(5); expect(root.querySelector('[aria-pressed=true][data-record-key]')?.textContent).toContain('Round 0');
  button('列表').click(); expect(state.mode).toBe('list'); button('较新记录').click(); expect(root.querySelectorAll('[data-record-key]')).toHaveLength(40);
  dispose(); await flushUi(); expect(disconnected).toHaveBeenCalled();
});
it('restores history navigation state safely', () => {
  const restored = restoreWorkbenchLocation({ panel: 'history', history: { selectedKey: 'key', page: 3, zoom: 1.2, mode: 'list', problemPath: 'Problems/Q.md' } }, { state: { ...DEFAULT_WORKBENCH_STATE, projectPath: 'Projects/P.md' }, scrollTop: 0 });
  expect(restored.state.panel).toBe('history'); expect(restored.state.history).toMatchObject({ selectedKey: 'key', page: 3, zoom: 1.2, mode: 'list' });
});
it('retains toolbar keyboard focus through repeated zoom and mode changes', () => {
  const { root } = setupDom(); const dispose = renderResearchHistoryPanel(root, snapshot([record(1),record(2)]), {}, {});
  button('放大').focus(); button('放大').click(); expect(document.activeElement?.textContent).toBe('放大');
  button('放大').click(); expect(document.activeElement?.textContent).toBe('放大');
  button('列表').focus(); button('列表').click(); expect(document.activeElement?.textContent).toBe('列表'); dispose();
});
