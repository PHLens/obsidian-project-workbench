import type { App } from 'obsidian';
import { isPathInDirectories } from '../model/data-scope';
import { parseNote } from '../model/frontmatter';
import { annotateProgressEntry, type ProgressEntry } from '../model/progress-markdown';
import { validateResearchParents } from '../model/research-history';
import type { ResearchReasoning } from '../model/research-reasoning';
import { writeValidationPlan, type ValidationPlan } from '../model/validation-plan';
import type { ChangeSummary } from '../model/types';
import type { ResearchWorkbenchSettings } from './settings-model';
import { assertExpectedHash, validateMarkdownPath, writeFrontmatterWithExpectedHash } from './vault-writes';
import { serializeProgressWrite, serializeResearchWrite, type ProgressSaveResult } from './progress-writes';
function checkScope(path: string, roots: string[], settings: ResearchWorkbenchSettings): void {
  validateMarkdownPath(path);
  if (!isPathInDirectories(path, roots) || Object.values(settings.templatePaths).includes(path)) throw new Error('文件已离开配置范围或属于模板，请重新加载。');
}
export async function writeResearchAnchor(app: App, path: string, expectedHash: string, patch: { research_question?: string; paper_claim?: string }, settings: ResearchWorkbenchSettings): Promise<void> {
  checkScope(path, settings.projectDirectories, settings);
  await writeFrontmatterWithExpectedHash(app, path, expectedHash, fields => {
    if (fields.type !== 'project') throw new Error('文件已不是项目。');
    for (const key of ['research_question', 'paper_claim'] as const) if (patch[key] !== undefined) fields[key] = patch[key]!.trim();
  });
}
export async function writeProblemPlan(app: App, path: string, expectedHash: string, plan: ValidationPlan, settings: ResearchWorkbenchSettings): Promise<void> {
  checkScope(path, settings.problemDirectories, settings); const file = app.vault.getFileByPath(path); if (!file) throw new Error('找不到问题文件。');
  await app.vault.process(file, raw => {
    assertExpectedHash(raw, expectedHash); if (parseNote({ path, content: raw }).frontmatter.type !== 'problem') throw new Error('文件已不是研究问题。');
    return writeValidationPlan(raw, plan);
  });
}
export function writeRecordReasoning(app: App, expected: ProgressEntry, reasoning: ResearchReasoning, settings: ResearchWorkbenchSettings, records: () => Promise<ChangeSummary[]>, at: string): Promise<ProgressSaveResult> {
  return serializeResearchWrite(app, async () => {
    checkScope(expected.path, settings.recordDirectories, settings);
    const fresh = await records();
    validateResearchParents({ path: expected.path, entryId: expected.id, blockId: expected.blockId } as ChangeSummary, reasoning.parents ?? [], fresh);
    return serializeProgressWrite(app, expected.path, async () => {
      const file = app.vault.getFileByPath(expected.path); if (!file) throw new Error('找不到原始记录。'); let entry: ProgressEntry | undefined;
      await app.vault.process(file, raw => {
        const result = annotateProgressEntry({ path: expected.path, content: raw }, expected, reasoning, { id: globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2), at }, settings.progressHeading);
        entry = result.entry; return result.content;
      });
      if (!entry) throw new Error('未能定位保存的记录。'); return { path: expected.path, entry };
    });
  });
}
