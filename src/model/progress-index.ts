import { isPathInDirectories, type WorkbenchDataScope } from './data-scope';
import { parseNote, parseNotes } from './frontmatter';
import { resolveAssociationPath } from './inbox';
import { parseProgressEntries } from './progress-markdown';
import type { ChangeSummary, VaultFile } from './types';

export type ProgressIndexOptions = Partial<Pick<WorkbenchDataScope, 'projectDirectories' | 'problemDirectories' | 'recordDirectories'>> & { progressHeading?: string; allRecords?: boolean };
export function projectProgressRecords(files: VaultFile[], projectPath: string, problemPaths: string[], options: ProgressIndexOptions): ChangeSummary[] {
  const entities = parseNotes(files).filter(note => note.frontmatter.type === 'project'
    ? !options.projectDirectories || isPathInDirectories(note.path, options.projectDirectories)
    : note.frontmatter.type === 'problem' && (!options.problemDirectories || isPathInDirectories(note.path, options.problemDirectories)));
  const types = new Map(entities.map(note => [note.path, note.frontmatter.type]));
  const scope = new Set(problemPaths);
  const result: ChangeSummary[] = [];
  for (const file of files) {
    if (options.recordDirectories && !isPathInDirectories(file.path, options.recordDirectories)) continue;
    for (const entry of parseProgressEntries(file, options.progressHeading ?? 'Research')) {
      const projectPaths: string[] = [], problems: string[] = [];
      const candidates = entry.explicitAssociations ? [entry.projectPath, entry.problemPath].filter((value): value is string => !!value) : entry.links;
      for (const link of candidates) {
        const path = resolveAssociationPath(link, entities); if (!path) continue;
        const destination = types.get(path) === 'project' ? projectPaths : problems;
        if (!destination.includes(path)) destination.push(path);
      }
      if (!options.allRecords && !projectPaths.includes(projectPath) && !problems.some(path => scope.has(path))) continue;
      const dateField = parseNote(file).frontmatter.date;
      const date = entry.date ?? (typeof dateField === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateField) ? dateField : undefined);
      if (!date) continue;
      const first = entry.body.split('\n').map(line => line.trim()).find(line => line && !/^(?:```|~~~)/.test(line)) ?? '研究进展';
      const title = entry.title || first.replace(/^#{1,6}\s+/, '').slice(0, 100);
      result.push({ path: file.path, title, date, time: entry.time, entryId: entry.id, blockId: entry.blockId, reasoning: entry.reasoning, reasoningUpdatedAt: entry.reasoningUpdatedAt, reasoningRevisions: entry.reasoningRevisions, reasoningOrigin: entry.reasoningOrigin, reasoningIssue: entry.reasoningIssue, planSource: entry.planSource, heading: entry.heading, recordGroup: entry.group, line: entry.line, body: entry.body, projectPaths, problemPaths: problems, source: { path: file.path, kind: 'record' } });
    }
  }
  return result.sort((a, b) => (b.date! + (b.time ?? '')).localeCompare(a.date! + (a.time ?? '')) || b.path.localeCompare(a.path) || (b.line ?? 0) - (a.line ?? 0));
}
