import { isPathInDirectories, type WorkbenchDataScope } from './data-scope';
import { parseNote, parseNotes } from './frontmatter';
import { resolveAssociationPath, stringLinks } from './inbox';
import { parseProgressEntries, type ProgressEntry } from './progress-markdown';
import { normalizeLink, type ChangeSummary, type Note, type VaultFile } from './types';

export type ProgressIndexOptions = Partial<Pick<WorkbenchDataScope, 'projectDirectories' | 'problemDirectories' | 'experimentDirectories' | 'recordDirectories'>> & {
  progressHeading?: string;
  ambiguousBasenames?: ReadonlySet<string>;
  allRecords?: boolean;
};

const nameKey = (name: string) => name.normalize('NFC').toLowerCase();

// Include filenames outside the read scope, never their contents.
export function ambiguousBasenames(files: { path: string }[]): Set<string> {
  const seen = new Set<string>(), duplicates = new Set<string>();
  for (const { path } of files) {
    const name = nameKey(path.split('/').pop()!.replace(/\.md$/i, ''));
    if (seen.has(name)) duplicates.add(name);
    seen.add(name);
  }
  return duplicates;
}

function progressAssociations(notes: Note[], options: ProgressIndexOptions) {
  const entities = notes.filter(note => note.frontmatter.type === 'project'
    ? !options.projectDirectories || isPathInDirectories(note.path, options.projectDirectories)
    : note.frontmatter.type === 'problem' && (!options.problemDirectories || isPathInDirectories(note.path, options.problemDirectories)));
  const experiments = notes.filter(note => note.frontmatter.type === 'experiment'
    && (!options.experimentDirectories || isPathInDirectories(note.path, options.experimentDirectories)));
  const duplicates = experiments.length ? options.ambiguousBasenames ?? ambiguousBasenames(notes) : undefined;
  const byPath = new Map([...entities, ...experiments].map(note => [note.path, note]));
  const byName = new Map<string, Note>();
  if (duplicates) {
    for (const note of byPath.values()) byName.set(nameKey(note.path.split('/').pop()!.replace(/\.md$/i, '')), note);
  }
  const resolve = (link: string) => {
    if (!duplicates) {
      const path = resolveAssociationPath(link, entities);
      return path ? byPath.get(path) : undefined;
    }
    const target = normalizeLink(link);
    if (!target) return;
    if (target.includes('/')) return byPath.get(target + '.md');
    const name = nameKey(target);
    return duplicates.has(name) ? undefined : byName.get(name);
  };

  return (entry: ProgressEntry) => {
    const projectPaths: string[] = [], problems: string[] = [];
    const add = (note: Note | undefined, expected?: 'project' | 'problem') => {
      if (!note || note.frontmatter.type === 'experiment' || (expected && note.frontmatter.type !== expected)) return;
      const paths = note.frontmatter.type === 'project' ? projectPaths : problems;
      if (!paths.includes(note.path)) paths.push(note.path);
    };
    if (entry.explicitAssociations && (entry.projectPath || entry.problemPath)) {
      for (const link of [entry.projectPath, entry.problemPath]) {
        const path = link && resolveAssociationPath(link, entities);
        if (path) add(byPath.get(path));
      }
    } else {
      for (const link of entry.links) {
        const note = resolve(link);
        if (note?.frontmatter.type === 'experiment') {
          // One hop only: links in an experiment's body are not associations.
          for (const project of stringLinks(note.frontmatter.project)) add(resolve(project), 'project');
          for (const problem of stringLinks(note.frontmatter.problems)) add(resolve(problem), 'problem');
        } else if (!entry.explicitAssociations) add(note);
      }
    }
    return { projectPaths, problems };
  };
}

export function projectProgressRecords(files: VaultFile[], projectPath: string, problemPaths: string[], options: ProgressIndexOptions): ChangeSummary[] {
  const associations = progressAssociations(parseNotes(files), options);
  const scope = new Set(problemPaths);
  const result: ChangeSummary[] = [];
  for (const file of files) {
    if (options.recordDirectories && !isPathInDirectories(file.path, options.recordDirectories)) continue;
    for (const entry of parseProgressEntries(file, options.progressHeading ?? 'Research')) {
      const { projectPaths, problems } = associations(entry);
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
