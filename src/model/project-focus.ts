import { stringLinks } from './inbox';
import { linkMatches, normalizeLink } from './types';

export const MAX_PROJECT_FOCUS = 3;

export function updateProblemFocus(value: unknown, problemPath: string, focused: boolean, files: Array<{ path: string }>): string[] {
  const current = stringLinks(value);
  const matches = (link: string) => linkMatches(link, problemPath, files);
  if (!focused) return current.filter(link => !matches(link));
  if (current.some(matches)) return current;
  const unique = new Set(current.map(link => {
    const target = normalizeLink(link);
    if (!target) return null;
    const file = files.find(file => file.path.replace(/\.md$/, '') === target || file.path.split('/').pop()?.replace(/\.md$/, '') === target);
    return file?.path ?? target;
  }).filter(Boolean));
  if (unique.size >= MAX_PROJECT_FOCUS) throw new Error(`每个项目最多设置 ${MAX_PROJECT_FOCUS} 个焦点问题，请先取消一个焦点。`);
  return [...current, `[[${problemPath}]]`];
}
