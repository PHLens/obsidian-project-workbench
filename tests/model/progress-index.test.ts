import { describe, expect, it } from 'vitest';
import { buildProjectSnapshot, buildTimelineEvents } from '../../src/model/project-snapshot';
import { appendProgressRecord, type ProgressDraft } from '../../src/model/progress-markdown';

const project = { path: 'Projects/P.md', content: '---\ntype: project\ntitle: Project P\nproblems: ["[[Problems/Q.md]]"]\n---\n# P' };
const other = { path: 'Projects/R.md', content: '---\ntype: project\nproblems: ["[[Problems/R.md]]"]\n---\n# R' };
const question = { path: 'Problems/Q.md', content: '---\ntype: problem\ntitle: Question Q\n---\n# Q' };
const otherQuestion = { path: 'Problems/R.md', content: '---\ntype: problem\n---\n# R' };
const draft: ProgressDraft = { id: 'entry-one', date: '2026-11-30', time: '14:30', title: 'Measured result', body: 'Measured a baseline.', project: { path: project.path, title: 'Project P' }, problem: { path: question.path, title: 'Question Q' } };
const options = { projectDirectories: ['Projects'], problemDirectories: ['Problems'], recordDirectories: ['Journal'] };

describe('experiment-linked progress', () => {
  const scope = { ...options, experimentDirectories: ['Lab'] };
  const trial = { path: 'Lab/Trial.md', content: '---\ntype: experiment\nproject: "[[P]]"\nproblems: ["[[Q]]", "[[Problems/Second.md|Second]]", "[[Missing]]"]\n---\n[[Problems/R]]' };
  const second = { ...question, path: 'Problems/Second.md' };
  const notes = [project, question, second, other, otherQuestion, trial];
  const daily = (body: string) => ({ path: 'Journal/2026-11-30.md', content: '## Research\n\n### 12:00 · Result\n\n' + body });

  it('inherits one hop for plain and ID-only entries, preserving separate sources and explicit selections', () => {
    const body = 'Summary.\n\n[[Trial]] [[Q]]';
    const idOnly = '<!-- workbench-progress {"id":"old-entry"} -->\n[[Lab/Trial#Result|Details]] [[Q]]\n\n^wb-progress-old-entry';
    const journal = daily(body + '\n\n### 12:10 · Detail\n\n' + idOnly);
    const native = appendProgressRecord(journal.content,
      { ...draft, project: undefined, problem: { path: otherQuestion.path, title: 'R' }, body });
    const files = [...notes, { ...journal, content: native.content }];
    const snapshot = buildProjectSnapshot(files, project.path, scope);
    expect(snapshot.records).toHaveLength(2);
    for (const record of snapshot.records) {
      expect(record.projectPaths).toEqual([project.path]);
      expect(record.problemPaths).toEqual([question.path, second.path]);
    }
    expect(buildTimelineEvents(files, snapshot, scope).map(e => e.title)).toEqual(['Detail', 'Result']);
    expect(snapshot.records[1]).toMatchObject({ body, heading: '12:00 · Result', line: 2 });
    expect(snapshot.records[1].entryId).toBeUndefined();
    expect(buildProjectSnapshot(files, other.path, scope).records.map(r => r.entryId)).toEqual([draft.id]);
  });

  it('requires a unique, scoped experiment and typed links, without following unrelated notes or code', () => {
    const collision = { path: 'Lab/other/Trial.md', content: '---\ntype: writing\n---' };
    const files = [...notes, collision, { ...trial, path: 'Lab/Report.md', content: trial.content.replace('experiment', 'writing') },
      { ...trial, path: 'LabArchive/Old.md' }, daily('[[Trial]] [[Report]] [[Old]] `[[Lab/Trial]]`')];
    expect(buildProjectSnapshot(files, project.path, scope).records).toEqual([]);
    const exact = [...files, { ...daily('[[Lab/Trial]]'), path: 'Journal/2026-12-01.md' }];
    expect(buildProjectSnapshot(exact, project.path, scope).records).toHaveLength(1);
    const disabled = { ...scope, experimentDirectories: [] };
    expect(buildProjectSnapshot(exact, project.path, disabled).records).toEqual([]);
    expect(buildProjectSnapshot([...notes, daily('[[q]]')], project.path, disabled).records).toEqual([]);
    expect(buildProjectSnapshot([...notes, daily('[[Q]]')], project.path, disabled).records).toHaveLength(1);
  });
});

describe('individual progress indexing', () => {
  it('retains problem-only records after Obsidian updates visible links for a renamed problem', () => {
    const raw = appendProgressRecord('## Research\n', { ...draft, project: undefined }).content.replace('[[Problems/Q|Question Q]]', '[[Problems/Renamed|Question Q]]');
    const renamedProject = { ...project, content: project.content.replace('Problems/Q.md', 'Problems/Renamed.md') };
    const renamedQuestion = { ...question, path: 'Problems/Renamed.md' };
    const snapshot = buildProjectSnapshot([renamedProject, renamedQuestion, { path: 'Journal/2026-11-30.md', content: raw }], project.path, options);
    expect(snapshot.records).toHaveLength(1); expect(snapshot.records[0].problemPaths).toEqual(['Problems/Renamed.md']);
  });
  it('retains project-only records after the associated project is renamed', () => {
    const raw = appendProgressRecord('## Research\n', { ...draft, problem: undefined }).content.replaceAll('[[Projects/P|Project P]]', '[[Projects/Renamed|Project P]]');
    const renamedProject = { ...project, path: 'Projects/Renamed.md' };
    const snapshot = buildProjectSnapshot([renamedProject, question, { path: 'Journal/2026-11-30.md', content: raw }], renamedProject.path, options);
    expect(snapshot.records).toHaveLength(1); expect(snapshot.records[0].projectPaths).toEqual(['Projects/Renamed.md']);
  });
  it('projects individual entries with dates, bodies and source locations from custom daily filenames', () => {
    const first = appendProgressRecord('# Day\n\n## Research\n', draft);
    const second = appendProgressRecord(first.content, { ...draft, id: 'entry-two', time: '15:00', title: 'Next result' });
    const records = { path: 'Journal/30 November.md', content: second.content };
    const files = [project, question, records]; const snapshot = buildProjectSnapshot(files, project.path, options);
    expect(snapshot.records).toHaveLength(2);
    expect(snapshot.records[0]).toMatchObject({ entryId: 'entry-two', title: 'Next result', date: '2026-11-30', time: '15:00', body: draft.body, problemPaths: [question.path] });
    expect(snapshot.records[0].line).toBeGreaterThan(snapshot.records[1].line!);
    expect(buildTimelineEvents(files, snapshot, options).map(event => event.entryId)).toEqual(['entry-two', 'entry-one']);
  });
  it('uses explicit associations rather than incidental links in native record content', () => {
    const raw = appendProgressRecord('## Research\n', { ...draft, body: 'Compare with [[Problems/R]].' }).content;
    const files = [project, other, question, otherQuestion, { path: 'Journal/2026-11-30.md', content: raw }];
    expect(buildProjectSnapshot(files, project.path, options).records).toHaveLength(1);
    expect(buildProjectSnapshot(files, other.path, options).records).toHaveLength(0);
  });
  it('reads legacy linked headings/bullets and skips title-only coincidences, reference links, and outside roots', () => {
    const files = [project, question,
      { path: 'Journal/2026-11-29.md', content: '## Research\n\n### 10:00 · Existing\n\n[[Problems/Q]] A result.\n\n- [[Projects/P]] — Another result\n\n### Reference\n[[Problems/R]]' },
      { path: 'Journal/2026-11-28.md', content: '## Research\n\n### Notes\n\nThe words Project P or Question Q appear here.\n\n### Reference\n[[Problems/Q]]' },
      { path: 'Outside/2026-11-30.md', content: '## Research\n\n### 11:00\n[[Problems/Q]]' },
    ];
    const snapshot = buildProjectSnapshot(files, project.path, options);
    expect(snapshot.records).toHaveLength(2);
    expect(snapshot.records.every(record => record.path === 'Journal/2026-11-29.md')).toBe(true);
  });
  it('does not treat fenced or inline code examples as legacy record associations', () => {
    const files = [project, question, { path: 'Journal/2026-11-30.md', content: '## Research\n\n### Syntax examples\n\n```md\n[[Problems/Q]]\n```\n\nInline `[[Projects/P]]` example.\n' }];
    expect(buildProjectSnapshot(files, project.path, options).records).toHaveLength(0);
  });
});
