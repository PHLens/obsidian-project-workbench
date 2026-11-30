import type { App } from 'obsidian';
import { updateProblemFocus } from '../model/project-focus';
import { writeFrontmatterWithExpectedHash, type WriteResult } from './vault-writes';

export function setProjectProblemFocus(app: App, projectPath: string, problemPath: string, focused: boolean, expectedHash: string, files: Array<{ path: string }> = app.vault.getMarkdownFiles()): Promise<WriteResult> {
  return writeFrontmatterWithExpectedHash(app, projectPath, expectedHash, frontmatter => {
    frontmatter.focus_problems = updateProblemFocus(frontmatter.focus_problems, problemPath, focused, files);
  });
}
