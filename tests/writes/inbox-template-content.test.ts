import { describe, expect, it } from 'vitest';
import { parseNote } from '../../src/model/frontmatter';
import { createInboxEntry } from '../../src/ui/inbox-writes';
import { interactiveVault } from '../helpers/interactive-vault';

const base = { title: 'Example paper', kind: 'paper' as const, content: 'Personal observation.\n\n- Verify the baseline\n- Compare the measurements', sourceValue: 'https://example.org/paper', projects: ['[[Projects/P.md]]'], problems: ['[[Problems/Q.md]]'] };
function savedBody(test: ReturnType<typeof interactiveVault>, path: string) {
  return parseNote({ path, content: test.contents.get(path)! }).body!;
}
describe('capture content with custom templates', () => {
  it.each(['paper', 'idea', 'note'] as const)('preserves submitted %s notes when a native template omits the content variable', async kind => {
    const template = '---\ncustom: retained\n---\n# {{title}}\n\n## Summary\n\n## Lessons learned\n';
    const test = interactiveVault({ 'Templates/source.md': template });
    const path = await createInboxEntry(test.app, { ...base, kind }, 'Inputs', { [kind]: 'Templates/source.md' });
    expect(savedBody(test, path)).toContain('\n## 备注\n\n' + base.content);
    expect(savedBody(test, path).split(base.content)).toHaveLength(2);
    expect(savedBody(test, path)).toContain('## Lessons learned');
    expect(parseNote({ path, content: test.contents.get(path)! }).frontmatter).toMatchObject({ custom: 'retained', input_kind: kind, source: base.sourceValue, problems: base.problems, projects: base.projects });
    expect(test.contents.get('Templates/source.md')).toBe(template);
  });

  it('preserves notes after Templater creates a paper review document', async () => {
    const template = '# <% tp.file.title %>\n\n## Summary\n\n## Strengths\n\n## Lessons learned\n';
    const test = interactiveVault({ 'Templates/review.md': template });
    Object.assign(test.app, { plugins: { getPlugin: () => ({ templater: {
      create_new_note_from_template: async (_template: unknown, folder: string | { path: string }, filename: string) => {
        const directory = typeof folder === 'string' ? folder : folder.path;
        return test.app.vault.create(directory + '/' + filename + '.md', '# ' + filename + '\n\n## Summary\n\n## Strengths\n\n## Lessons learned\n');
      },
    } }) } });
    const path = await createInboxEntry(test.app, base, 'Inputs', { paper: 'Templates/review.md' });
    const body = savedBody(test, path);
    expect(body).toContain('## Summary'); expect(body).toContain('## Strengths');
    expect(body).toContain('\n## 备注\n\n' + base.content);
    expect(body.split(base.content)).toHaveLength(2);
  });

  it.each(['## Notes\n\n{{content}}', 'My notes: {{content}}', '{{content}}\n\n## Summary'])('does not duplicate a native body placeholder: %s', async placement => {
    const test = interactiveVault({ 'Templates/source.md': '# {{title}}\n\n' + placement });
    const path = await createInboxEntry(test.app, base, 'Inputs', { paper: 'Templates/source.md' });
    expect(savedBody(test, path).split(base.content)).toHaveLength(2);
    expect(savedBody(test, path)).not.toContain('## 备注');
  });

  it('does not mistake a frontmatter-only variable for notes saved in the body', async () => {
    const content = 'An observation';
    const test = interactiveVault({ 'Templates/source.md': '---\nsummary: "{{content}}"\n---\n# {{title}}\n\n## Summary\n' });
    const path = await createInboxEntry(test.app, { ...base, content }, 'Inputs', { paper: 'Templates/source.md' });
    expect(parseNote({ path, content: test.contents.get(path)! }).frontmatter.summary).toBe(content);
    expect(savedBody(test, path)).toContain('\n## 备注\n\n' + content);
  });

  it('does not treat an existing title or section heading as the submitted notes', async () => {
    const test = interactiveVault({ 'Templates/source.md': '# {{title}}\n\n## Summary\n' });
    const path = await createInboxEntry(test.app, { ...base, title: 'Summary', content: 'Summary' }, 'Inputs', { paper: 'Templates/source.md' });
    expect(savedBody(test, path)).toContain('\n## 备注\n\nSummary');
  });

  it('retains built-in content without adding an extra notes section', async () => {
    const test = interactiveVault({});
    const path = await createInboxEntry(test.app, base, 'Inputs');
    expect(savedBody(test, path).split(base.content)).toHaveLength(2);
    expect(savedBody(test, path)).not.toContain('## 备注');
  });

  it('leaves an empty capture field empty', async () => {
    const test = interactiveVault({ 'Templates/source.md': '# {{title}}\n\n## Summary\n' });
    const path = await createInboxEntry(test.app, { ...base, content: '' }, 'Inputs', { paper: 'Templates/source.md' });
    expect(savedBody(test, path)).not.toContain('## 备注');
  });

  it('keeps content that Templater already included exactly once', async () => {
    const test = interactiveVault({ 'Templates/review.md': '# <% tp.file.title %>' });
    Object.assign(test.app, { plugins: { getPlugin: () => ({ templater: {
      create_new_note_from_template: async (_template: unknown, folder: string | { path: string }, filename: string) => test.app.vault.create((typeof folder === 'string' ? folder : folder.path) + '/' + filename + '.md', '# ' + filename + '\n\n' + base.content + '\n'),
    } }) } });
    const path = await createInboxEntry(test.app, base, 'Inputs', { paper: 'Templates/review.md' });
    expect(savedBody(test, path).split(base.content)).toHaveLength(2);
    expect(savedBody(test, path)).not.toContain('## 备注');
  });

  it.each(['native', 'templater'])('keeps an existing paper intact when creating another title through %s', async engine => {
    const original = '# Existing paper\n\nPreviously saved personal notes.';
    const test = interactiveVault({
      'Inputs/Example paper.md': original,
      'Templates/review.md': engine === 'native' ? '# {{title}}\n\n## Summary\n' : '# <% tp.file.title %>\n\n## Summary\n',
    });
    if (engine === 'templater') Object.assign(test.app, { plugins: { getPlugin: () => ({ templater: {
      create_new_note_from_template: async (_template: unknown, folder: string | { path: string }, filename: string) => {
        const directory = typeof folder === 'string' ? folder : folder.path;
        let target = directory + '/' + filename + '.md';
        for (let i = 2; test.app.vault.getAbstractFileByPath(target); i++) target = directory + '/' + filename + ' (' + i + ').md';
        return test.app.vault.create(target, '# ' + filename + '\n\n## Summary\n');
      },
    } }) } });
    const path = await createInboxEntry(test.app, base, 'Inputs', { paper: 'Templates/review.md' });
    expect(path).toBe('Inputs/Example paper (2).md');
    expect(test.contents.get('Inputs/Example paper.md')).toBe(original);
    expect(savedBody(test, path)).toContain(base.content);
  });
});
