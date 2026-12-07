export const WRITING_SECTIONS = ['introduction', 'method', 'experiments'] as const;
export type WritingSection = typeof WRITING_SECTIONS[number];
export type MaterialSection = WritingSection | 'general';
export const WRITING_STAGES = ['framing', 'introduction', 'method', 'experiments', 'revision', 'final'] as const;
export type WritingStage = typeof WRITING_STAGES[number];
export interface WritingPractice { state?: 'todo' | 'draft' | 'ready'; currentExercise?: string; outline?: string; attempt?: string; evidenceGap?: string; feedback?: string; nextRevision?: string; }
export interface WritingMaterial { id: string; source: string; section: MaterialSection; purpose: string; }
export type WritingRegion = WritingSection | 'argument' | 'materials' | 'manuscript';
export interface WritingLabSnapshot {
  path: string; title: string; kind?: string; stage?: WritingStage; centralClaim: string; audience: string; initialized: boolean;
  argument: { supportingClaims: string; evidenceGaps: string }; practice: Record<WritingSection, WritingPractice>;
  materials: WritingMaterial[]; legacyMaterials?: string[]; diagnostics: string[]; regionLines: Partial<Record<WritingRegion, number>>;
}
export interface WritingInitPlan { content: string; additions: string[]; changed: boolean; }
export const WRITING_GUIDES: Record<WritingSection, string> = {
  introduction: '背景 → 缺口 → 问题 → insight → 贡献边界',
  method: '假设 → 设计 → 机制 → 实现 → 适用范围',
  experiments: '命题 → 设置与对照 → 指标 → 结果 → 解释与局限',
};
