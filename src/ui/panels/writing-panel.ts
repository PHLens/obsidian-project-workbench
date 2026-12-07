import type { WritingLabSnapshot, WritingMaterial, WritingRegion } from '../../model/writing-types';
import { WRITING_SECTIONS, WRITING_GUIDES } from '../../model/writing-types';
export interface WritingActions {
 importWritingMaterials:(path:string)=>void;
 selectWriting:(path:string)=>void;createWriting:()=>void;associateWriting:()=>void;initializeWriting:(path:string)=>void;
 editWritingSummary:(path:string)=>void;editWritingArgument:(path:string)=>void;openWritingRegion:(path:string,region?:WritingRegion)=>void;
 addWritingMaterial:(path:string,material?:WritingMaterial)=>void;removeWritingMaterial:(path:string,id:string)=>void;openWritingMaterial:(path:string,link:string)=>void;openWritingSettings:()=>void;
}
export interface WritingPanelContext { drafts:WritingLabSnapshot[];selectedPath?:string;configured:boolean;projectTitle:string;projectClaim?:string; }
export function renderWritingPanel(container:HTMLElement,context:WritingPanelContext,actions:WritingActions):void{
 const panel=container.createDiv({cls:'rw-panel rw-writing-panel'});
 const head=panel.createDiv({cls:'rw-section-head'});head.createEl('h2',{text:context.projectTitle+' · Writing'});
 const controls=head.createDiv({cls:'rw-section-actions'});
 const btn=(parent:HTMLElement,text:string,action:()=>void,primary=false)=>{const b=parent.createEl('button',{cls:'rw-button'+(primary?' rw-primary':''),text});b.onclick=action;return b;};
 if(!context.configured){panel.createEl('p',{text:'先配置写作目录，选择已有稿件文件夹。'});btn(panel,'设置写作目录',actions.openWritingSettings);return;}
 btn(controls,'新建稿件',actions.createWriting);btn(controls,'关联已有稿件',actions.associateWriting);
 if(!context.drafts.length){panel.createEl('p',{cls:'rw-muted',text:'当前项目还没有稿件。从一条候选主张或一个段落开始。'});return;}
 const select=panel.createEl('select',{cls:'rw-modal-control',attr:{'aria-label':'当前稿件'}});context.drafts.forEach(d=>select.createEl('option',{text:d.title,value:d.path}));
 const draft=context.drafts.find(d=>d.path===context.selectedPath)??context.drafts[0];select.value=draft.path;select.onchange=()=>actions.selectWriting(select.value);
 if(context.selectedPath&&context.selectedPath!==draft.path)panel.createEl('p',{cls:'rw-muted',text:'先前稿件已不可用，显示当前项目的其他稿件。'});
 panel.createEl('h3',{text:draft.title,attr:{'data-writing-title':''}});const summary=panel.createDiv({cls:'rw-writing-summary'});
 summary.createEl('small',{cls:'rw-muted',text:'候选主张'+(draft.stage?' · '+draft.stage:'')});summary.createEl('p',{text:draft.centralClaim||'尚未明确：这篇稿件准备论证什么？'});
 if(draft.audience)summary.createEl('p',{cls:'rw-muted',text:'读者：'+draft.audience});
 if(context.projectClaim)summary.createEl('p',{cls:'rw-muted',text:'项目主张（参考）：'+context.projectClaim});
 btn(summary,'编辑主张',()=>actions.editWritingSummary(draft.path));btn(summary,'打开正文',()=>actions.openWritingRegion(draft.path,draft.initialized?'manuscript':undefined));
 draft.diagnostics.forEach(text=>panel.createEl('p',{cls:'rw-form-error',text,attr:{role:'status'}}));
 if(!draft.initialized){panel.createEl('p',{text:'已有正文保留原样。启用后添加论证主线、章节练习和素材入口。'});btn(panel,'启用写作练习',()=>actions.initializeWriting(draft.path),true);return;}
 if(draft.legacyMaterials?.length){const legacy=panel.createDiv({cls:'rw-writing-materials'});legacy.createEl('h3',{text:'原有素材关联'});draft.legacyMaterials.forEach(source=>btn(legacy,source,()=>actions.openWritingMaterial(draft.path,source)));btn(legacy,'导入旧素材',()=>actions.importWritingMaterials(draft.path));}
 const argument=panel.createDiv({cls:'rw-writing-argument'});argument.createEl('h3',{text:'论证主线'});
 argument.createEl('p',{text:draft.argument.supportingClaims||'支撑主张待整理。'});argument.createEl('small',{cls:'rw-muted',text:'证据缺口'});argument.createEl('p',{text:draft.argument.evidenceGaps||'哪些证据仍不足，哪些解释需要排除？'});btn(argument,'编辑论证',()=>actions.editWritingArgument(draft.path));
 const cards=panel.createDiv({cls:'rw-writing-practices'});
 for(const section of WRITING_SECTIONS){const practice=draft.practice[section],card=cards.createDiv({cls:'rw-writing-practice'});card.createEl('h3',{text:section[0].toUpperCase()+section.slice(1)});card.createEl('p',{cls:'rw-muted',text:WRITING_GUIDES[section]});
  card.createEl('strong',{text:practice.nextRevision||practice.currentExercise||'从一段论证开始'});
  if(practice.attempt)card.createEl('p',{cls:'rw-writing-excerpt',text:practice.attempt});
  if(practice.evidenceGap)card.createEl('p',{cls:'rw-writing-gap',text:'证据 / 缺口：'+practice.evidenceGap});
  if(practice.feedback)card.createEl('p',{text:'反馈：'+practice.feedback});
  btn(card,'继续练习',()=>actions.openWritingRegion(draft.path,section),true);
 }
 const materials=panel.createDiv({cls:'rw-writing-materials'});const mh=materials.createDiv({cls:'rw-section-head'});mh.createEl('h3',{text:'素材 · '+draft.materials.length+' 条 · 未归位 '+draft.materials.filter(m=>m.section==='general').length});btn(mh,'添加素材',()=>actions.addWritingMaterial(draft.path));
 if(!draft.materials.length)materials.createEl('p',{cls:'rw-muted',text:'链接到具体研究记录、论文段落或实验结果，并说明它支持或质疑什么。'});
 for(const material of draft.materials){const row=materials.createDiv({cls:'rw-writing-material'});row.createEl('small',{cls:'rw-muted',text:material.section==='general'?'未归位':material.section});
  btn(row,material.source,()=>actions.openWritingMaterial(draft.path,material.source));row.createEl('p',{text:material.purpose||'用途待补充'});
  const actionsEl=row.createDiv({cls:'rw-section-actions'});btn(actionsEl,'编辑关联',()=>actions.addWritingMaterial(draft.path,material));btn(actionsEl,'移除关联',()=>actions.removeWritingMaterial(draft.path,material.id));
 }
 const help=panel.createEl('details');help.createEl('summary',{text:'怎样练习闭环'});help.createEl('p',{text:'观察 → 候选主张 → 机制 → 区分不同解释的实验 → 有边界的结论 → 修改段落。练习区保留提纲、段落尝试、证据缺口、反馈和下一版；稳定段落再整理进正文。'});
}
