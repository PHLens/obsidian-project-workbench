import { expect, it } from 'vitest';
import { progressVault } from '../helpers/progress-vault';
import { DEFAULT_SETTINGS } from '../../src/ui/settings-model';
import { ResearchContextStore } from '../../src/ui/research-context-store';
it('loads all scoped records for relationship validation even when they have no project', async () => {
  const test = progressVault({ 'Journal/2026-11-30.md': '## Research\n\n### 14:30\nAn unassociated observation.' });
  const store = new ResearchContextStore(test.app, () => ({ ...DEFAULT_SETTINGS, recordDirectories: ['Journal'] }), () => false);
  expect((await store.load()).records).toHaveLength(1); store.dispose();
});
