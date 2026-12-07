import type { App } from 'obsidian';
import { ResearchTextModal } from './research-text-modal';
export interface ResearchAnchor { research_question?: string; paper_claim?: string; }
export class ResearchAnchorModal extends ResearchTextModal {
  constructor(app: App, initial: ResearchAnchor, submit: (patch: ResearchAnchor) => Promise<void>) {
    super(app, '项目研究方向', [
      { key: 'research_question', label: '当前核心研究问题', description: '项目最终希望回答什么？', value: initial.research_question },
      { key: 'paper_claim', label: '暂定论文贡献', description: '希望用什么证据支持什么贡献？可随认识更新。', value: initial.paper_claim },
    ], async value => {
      const patch: ResearchAnchor = {};
      for (const key of ['research_question', 'paper_claim'] as const) if (value[key] !== (initial[key] ?? '').trim()) patch[key] = value[key];
      if (Object.keys(patch).length) await submit(patch);
    });
  }
}
