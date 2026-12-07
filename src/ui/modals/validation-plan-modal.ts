import type { App } from 'obsidian';
import { VALIDATION_FIELDS, type ValidationPlan } from '../../model/validation-plan';
import { ResearchTextModal } from './research-text-modal';
export class ValidationPlanModal extends ResearchTextModal {
  constructor(app: App, initial: ValidationPlan, submit: (plan: ValidationPlan) => Promise<void>) {
    const descriptions = { claim: '这一步要检验哪个判断或假设？', why: '它与项目目标有什么关系？为什么现在做？', method: '采用哪些方法、对照或消融？', criteria: '哪些结果支持、否定或仍无法区分这个判断？' };
    super(app, '问题验证计划', VALIDATION_FIELDS.map(([key, label]) => ({ key, label, value: initial[key], description: descriptions[key] })), submit);
  }
}
