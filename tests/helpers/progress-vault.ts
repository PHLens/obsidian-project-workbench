import { vi } from 'vitest';
import { interactiveVault } from './interactive-vault';
import { parseNote } from '../../src/model/frontmatter';

export function progressVault(initial: Record<string, string> = {}, configuration: unknown = { folder: 'Journal', format: 'YYYY-MM-DD', template: '' }) {
  const folders = new Set(['Journal', 'Templates', 'Projects', 'Problems']);
  for (const path of Object.keys(initial)) {
    const parts = path.split('/'); parts.pop();
    while (parts.length) { folders.add(parts.join('/')); parts.pop(); }
  }
  const test = interactiveVault(initial, [...folders]);
  const config = new Map<string, string>();
  if (configuration !== undefined) config.set('.obsidian-desktop/daily-notes.json', JSON.stringify(configuration));
  Object.assign(test.app.vault, {
    configDir: '.obsidian-desktop',
    adapter: { exists: async (path: string) => config.has(path), read: vi.fn(async (path: string) => { if (!config.has(path)) throw new Error('Missing config'); return config.get(path)!; }) },
    createFolder: vi.fn(async (path: string) => { folders.add(path); return { path, children: [] }; }),
    getAbstractFileByPath: (path: string) => test.files.get(path) ?? (folders.has(path) ? { path, children: [] } : null),
    delete: vi.fn(async (file: { path: string }) => { test.files.delete(file.path); test.contents.delete(file.path); }),
  });
  test.app.metadataCache.getFileCache = file => ({ frontmatter: parseNote({ path: file.path, content: test.contents.get(file.path) ?? '' }).frontmatter }) as never;
  return { ...test, config, folders };
}
