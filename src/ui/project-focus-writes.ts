import type { App } from 'obsidian';
import { updateProblemFocus } from '../model/project-focus';
import { writeFrontmatterWithExpectedHash, type WriteResult } from './vault-writes';

export function setProjectProblemFocus(app: App, projectPath: string, problemPath: string, focused: boolean, expectedHash: string): Promise<WriteResult> {
  const files = app.vault.getMarkdownFiles();
  return writeFrontmatterWithExpectedHash(app, projectPath, expectedHash, frontmatter => {
    frontmatter.focus_problems = updateProblemFocus(frontmatter.focus_problems, problemPath, focused, files);
  });
}
