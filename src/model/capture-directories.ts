import type { InputKind } from './inbox';

export const CAPTURE_KINDS: readonly InputKind[] = ['paper', 'idea', 'note'];
export type CaptureDirectories = Record<InputKind, string[]>;

export function validateCaptureDirectory(value: string): void {
  if (!value || /[\\\u0000-\u001f\u007f]/.test(value) || /^(\/|~(?:\/|$)|[a-z][a-z\d+.-]*:)/i.test(value)
    || value.split('/').some(segment => !segment.trim() || segment === '.' || segment === '..' || /^\.obsidian/i.test(segment))) {
    throw new Error('请填写 Vault 根目录下的相对目录，不能包含绝对路径、空路径段、..、反斜杠或 Obsidian 配置目录。');
  }
}

export function parseDirectoryDraft(value: string): string[] {
  const directories = value.split(',').map(path => path.trim()).filter(Boolean);
  directories.forEach(validateCaptureDirectory);
  return [...new Set(directories)];
}

function safeDirectories(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((path): path is string => typeof path === 'string').map(path => path.trim()).filter(path => {
    try { validateCaptureDirectory(path); return true; } catch { return false; }
  }))];
}

export function normalizeCaptureDirectories(value: unknown): CaptureDirectories {
  const map = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return { paper: safeDirectories(map.paper), idea: safeDirectories(map.idea), note: safeDirectories(map.note) };
}

export function captureDestinations(kind: InputKind, configured: CaptureDirectories, fallback: string[]): string[] {
  const directories = normalizeCaptureDirectories(configured)[kind];
  return directories.length ? directories : safeDirectories(fallback);
}

export function effectiveInputDirectories(configured: CaptureDirectories, fallback: string[]): string[] {
  const normalized = normalizeCaptureDirectories(configured);
  return [...new Set([...safeDirectories(fallback), ...CAPTURE_KINDS.flatMap(kind => normalized[kind])])];
}
