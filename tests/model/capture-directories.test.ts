import { describe, expect, it } from 'vitest';
import { captureDestinations, effectiveInputDirectories, normalizeCaptureDirectories, parseDirectoryDraft } from '../../src/model/capture-directories';

describe('material destination configuration', () => {
  it('uses per-kind destinations in order with legacy fallback only for empty kinds', () => {
    const configured = { paper: ['Library/Papers', 'Library/Reviews'], idea: ['Ideas'], note: [] };
    expect(captureDestinations('paper', configured, ['Inputs'])).toEqual(['Library/Papers', 'Library/Reviews']);
    expect(captureDestinations('note', configured, ['Inputs'])).toEqual(['Inputs']);
    expect(effectiveInputDirectories(configured, ['Inputs', 'Ideas'])).toEqual(['Inputs', 'Ideas', 'Library/Papers', 'Library/Reviews']);
  });
  it('normalizes partial or malformed saved maps without exposing invalid write options', () => {
    expect(normalizeCaptureDirectories({ paper: ['Papers', '/Private', '../Outside', '.obsidian/plugins', 'Papers'], idea: 'Ideas' })).toEqual({ paper: ['Papers'], idea: [], note: [] });
    expect(normalizeCaptureDirectories(null)).toEqual({ paper: [], idea: [], note: [] });
    expect(captureDestinations('note', { paper: [], idea: [], note: [] }, ['/Inputs', 'Inputs//Other', 'Valid'])).toEqual(['Valid']);
  });
  it('keeps Unicode and spaces and deduplicates a directory draft', () => {
    expect(parseDirectoryDraft(' Library/Paper reviews, 资料/论文, Library/Paper reviews ')).toEqual(['Library/Paper reviews', '资料/论文']);
    expect(parseDirectoryDraft('')).toEqual([]);
  });
  it.each(['/Papers', '//host/Papers', '../Papers', 'Papers/../Other', './Papers', 'Papers//Other', 'Papers/', 'C:/Papers', 'C:Papers', 'Papers\\Other', '.obsidian', 'Library/.obsidian-mobile/plugins', 'Papers\nOther'])('rejects an unsafe directory before normalization: %s', path => {
    expect(() => parseDirectoryDraft(path)).toThrow();
  });
});
