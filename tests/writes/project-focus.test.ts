import { describe, expect, it } from 'vitest';
import { parseNote } from '../../src/model/frontmatter';
import { interactiveVault } from '../helpers/interactive-vault';
import { createProblemForProject, linkExistingProblemToProject, sha256 } from '../../src/ui/vault-writes';
import { setProjectProblemFocus } from '../../src/ui/project-focus-writes';

const problem = '---\ntype: problem\n---\n# Q';
function setup(focus = ['[[Problems/A.md]]', '[[Problems/B.md]]', '[[Problems/C.md]]']) {
  const raw = '---\ntype: project\nproblems: ["[[Problems/A.md]]", "[[Problems/B.md]]", "[[Problems/C.md]]", "[[Problems/D.md]]"]\nfocus_problems: ' + JSON.stringify(focus) + '\ncustom: kept\n---\n# P\n\nOriginal body';
  const test = interactiveVault({ 'Projects/P.md': raw, 'Projects/R.md': '---\ntype: project\n---\n# R', ...Object.fromEntries(['A', 'B', 'C', 'D'].map(name => ['Problems/' + name + '.md', problem])) });
  return { ...test, raw };
}
const fields = (test: ReturnType<typeof setup>, path = 'Projects/P.md') => parseNote({ path, content: test.contents.get(path)! }).frontmatter;

describe('per-project focus limit', () => {
  it('permits three simultaneous focuses and preserves unrelated project content', async () => {
    const test = setup([]);
    for (const name of ['A', 'B', 'C']) await setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/' + name + '.md', true, sha256(test.contents.get('Projects/P.md')!));
    expect(fields(test).focus_problems).toEqual(['[[Problems/A.md]]', '[[Problems/B.md]]', '[[Problems/C.md]]']);
    expect(fields(test).custom).toBe('kept'); expect(test.contents.get('Projects/P.md')).toContain('Original body');
  });
  it('rejects a fourth focus atomically and permits a replacement after cancellation', async () => {
    const test = setup();
    await expect(setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/D.md', true, sha256(test.raw))).rejects.toThrow('3');
    expect(test.contents.get('Projects/P.md')).toBe(test.raw);
    await setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/B.md', false, sha256(test.raw));
    await setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/D.md', true, sha256(test.contents.get('Projects/P.md')!));
    expect(fields(test).focus_problems).toEqual(['[[Problems/A.md]]', '[[Problems/C.md]]', '[[Problems/D.md]]']);
  });
  it('counts aliases for the same problem once and preserves existing link labels', async () => {
    const test = setup(['[[A|Alias]]', '[[Problems/A.md]]', '[[Problems/B.md]]']);
    await setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/C.md', true, sha256(test.raw));
    expect(fields(test).focus_problems).toEqual(['[[A|Alias]]', '[[Problems/A.md]]', '[[Problems/B.md]]', '[[Problems/C.md]]']);
    await expect(setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/D.md', true, sha256(test.contents.get('Projects/P.md')!))).rejects.toThrow('3');
  });
  it('keeps limits independent between projects', async () => {
    const test = setup();
    await setProjectProblemFocus(test.app, 'Projects/R.md', 'Problems/D.md', true, sha256(test.contents.get('Projects/R.md')!));
    expect(fields(test, 'Projects/R.md').focus_problems).toEqual(['[[Problems/D.md]]']);
    expect(test.contents.get('Projects/P.md')).toBe(test.raw);
  });
  it('allows removing legacy excess focuses without deleting the others', async () => {
    const test = setup(['[[A]]', '[[B]]', '[[C]]', '[[D]]']);
    await setProjectProblemFocus(test.app, 'Projects/P.md', 'Problems/D.md', false, sha256(test.raw));
    expect(fields(test).focus_problems).toEqual(['[[A]]', '[[B]]', '[[C]]']);
  });
  it('blocks association with focus when all slots are occupied', async () => {
    const test = setup();
    await expect(linkExistingProblemToProject(test.app, 'Projects/P.md', 'Problems/D.md', { focus: true, expectedHash: sha256(test.raw) })).rejects.toThrow('3');
    expect(test.contents.get('Projects/P.md')).toBe(test.raw);
  });
  it('uses the displayed file scope when counting aliases during focused association', async () => {
    const test = setup(['[[A|Alias]]', '[[Problems/A.md]]', '[[Problems/B.md]]']);
    const outside = await test.app.vault.create('Outside/A.md', '# Outside');
    test.app.vault.getMarkdownFiles = () => [outside, ...test.files.values()].filter((file, index, all) => all.indexOf(file) === index) as never;
    const focusFiles = [...test.files.values()].filter(file => !file.path.startsWith('Outside/'));
    await linkExistingProblemToProject(test.app, 'Projects/P.md', 'Problems/C.md', { focus: true, expectedHash: sha256(test.raw), focusFiles });
    expect(fields(test).focus_problems).toEqual(['[[A|Alias]]', '[[Problems/A.md]]', '[[Problems/B.md]]', '[[Problems/C.md]]']);
  });
  it('uses the displayed file scope when counting aliases during focused creation', async () => {
    const test = setup(['[[A|Alias]]', '[[Problems/A.md]]', '[[Problems/B.md]]']);
    const outside = await test.app.vault.create('Outside/A.md', '# Outside');
    test.app.vault.getMarkdownFiles = () => [outside, ...test.files.values()].filter((file, index, all) => all.indexOf(file) === index) as never;
    const focusFiles = [...test.files.values()].filter(file => !file.path.startsWith('Outside/'));
    await createProblemForProject(test.app, 'Projects/P.md', { title: 'New', question: 'Question', status: 'active', stage: 'inbox', researchRole: 'mainline', focus: true }, { problemDirectories: ['Problems'] }, {}, focusFiles);
    expect(fields(test).focus_problems).toEqual(['[[A|Alias]]', '[[Problems/A.md]]', '[[Problems/B.md]]', '[[Problems/New.md]]']);
  });
  it('rejects focused creation before creating a note when all slots are occupied', async () => {
    const test = setup();
    await expect(createProblemForProject(test.app, 'Projects/P.md', { title: 'New', question: 'Question', status: 'active', stage: 'inbox', researchRole: 'mainline', focus: true }, { problemDirectories: ['Problems'] })).rejects.toThrow('3');
    expect(test.create).not.toHaveBeenCalled(); expect(test.contents.get('Projects/P.md')).toBe(test.raw);
  });
});
