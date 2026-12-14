import { PluginSettingTab, Setting, App, Plugin } from 'obsidian';
import type { ResearchWorkbenchSettings, SettingsPatch } from './settings-model';
import { DEFAULT_SETTINGS } from './settings-model';
import { normalizeCaptureDirectories, parseDirectoryDraft } from '../model/capture-directories';
import type { WorkbenchDataScope } from '../model/data-scope';
import { normalizeTemplatePaths, type TemplateType } from './template-renderer';
export { DEFAULT_SETTINGS } from './settings-model';
import type { WorkbenchDensity } from '../model/view-state';
export class ResearchWorkbenchSettingTab extends PluginSettingTab {
  private readonly workbenchPlugin: Plugin & { settings: ResearchWorkbenchSettings; saveSettings: (patch?: SettingsPatch) => Promise<void> };
  constructor(app: App, plugin: Plugin & { settings: ResearchWorkbenchSettings; saveSettings: (patch?: SettingsPatch) => Promise<void> }) { super(app, plugin); this.workbenchPlugin = plugin; }
  display(): void {
    const plugin = this.workbenchPlugin; this.containerEl.empty(); new Setting(this.containerEl).setName('Appearance').setHeading();
    new Setting(this.containerEl).setName('信息密度').addDropdown((dropdown) => dropdown.addOptions({ comfortable: '舒适', standard: '标准', compact: '紧凑' }).setValue(plugin.settings.density).onChange(async (value) => { await plugin.saveSettings({ density: value as WorkbenchDensity }); }));
    new Setting(this.containerEl).setName('强调色').addDropdown((dropdown) => dropdown.addOptions({ theme: '跟随 Obsidian', indigo: '靛紫' }).setValue(plugin.settings.accentMode).onChange(async (value) => { await plugin.saveSettings({ accentMode: value as ResearchWorkbenchSettings['accentMode'] }); }));
    new Setting(this.containerEl).setName('标签显示').addDropdown((dropdown) => dropdown.addOptions({ full: '完整', compact: '紧凑', icon: '只显示图标' }).setValue(plugin.settings.tagMode).onChange(async (value) => { await plugin.saveSettings({ tagMode: value as ResearchWorkbenchSettings['tagMode'] }); }));
    new Setting(this.containerEl).setName('图标风格').addDropdown((dropdown) => dropdown.addOptions({ linear: '线性', solid: '实心' }).setValue(plugin.settings.iconStyle).onChange(async (value) => { await plugin.saveSettings({ iconStyle: value as ResearchWorkbenchSettings['iconStyle'] }); }));
    new Setting(this.containerEl).setName('Templates').setHeading();
    const templateSetting = (name: string, key: TemplateType): void => {
      new Setting(this.containerEl).setName(name).setDesc('Vault 内相对 Markdown 路径；留空使用内置模板。').addText((text) => { text.inputEl.setAttribute('aria-label', name); text.setValue(plugin.settings.templatePaths[key]).onChange(async (value) => { await plugin.saveSettings({ templatePaths: { [key]: normalizeTemplatePaths({ [key]: value })[key] } }); }); });
    };
    templateSetting('项目模板', 'project'); templateSetting('问题模板', 'problem'); templateSetting('任务模板', 'task'); templateSetting('论文模板', 'paper'); templateSetting('想法模板', 'idea'); templateSetting('笔记模板', 'note');
    new Setting(this.containerEl).setName('Data scope').setHeading();
    const scopeKeys: (keyof WorkbenchDataScope)[] = ['projectDirectories', 'problemDirectories', 'experimentDirectories', 'taskDirectories', 'inputDirectories', 'recordDirectories'];
    const capture = normalizeCaptureDirectories(plugin.settings.captureDirectories);
    const drafts = new Map<string, { name: string; value: string }>();
    const controls: HTMLInputElement[] = [];
    const directorySetting = (name: string, description: string, key: string, initial: string[]): void => {
      const draft = { name, value: initial.join(', ') }; drafts.set(key, draft);
      new Setting(this.containerEl).setName(name).setDesc(description).addText(text => {
        text.inputEl.setAttribute('aria-label', name); controls.push(text.inputEl);
        text.setValue(draft.value).onChange(value => { draft.value = value; });
      });
    };
    directorySetting('项目目录', '只读取和监听这些目录中的项目 Markdown。路径相对 Vault 根目录，多个目录用逗号分隔。', 'projectDirectories', plugin.settings.projectDirectories);
    directorySetting('问题目录', '只读取这些目录中的研究问题。', 'problemDirectories', plugin.settings.problemDirectories);
    directorySetting('实验目录', '从日记链接的实验笔记读取 project 和 problems 关联。留空不索引实验。', 'experimentDirectories', plugin.settings.experimentDirectories);
    directorySetting('任务目录', '只读取这些目录中的任务。', 'taskDirectories', plugin.settings.taskDirectories);
    directorySetting('资料默认目录', '资料类型未单独配置时使用这些目录；第一项为默认保存位置。', 'inputDirectories', plugin.settings.inputDirectories);
    directorySetting('进展记录目录', '读取这些目录中的研究进展，并限制日记写入范围；日记目录、日期格式和模板沿用 Daily Notes 设置。', 'recordDirectories', plugin.settings.recordDirectories);
    let progressHeading = plugin.settings.progressHeading;
    new Setting(this.containerEl).setName('研究记录小节标题').setDesc('默认 Research，兼容既有研究记录标题；修改后点击下方应用目录设置。').addText(text => {
      text.inputEl.setAttribute('aria-label', '研究记录小节标题'); controls.push(text.inputEl);
      text.setValue(progressHeading).onChange(value => { progressHeading = value; });
    });
    new Setting(this.containerEl).setName('资料保存目录').setHeading();
    for (const [kind, name] of [['paper', '论文保存目录'], ['idea', '想法保存目录'], ['note', '笔记保存目录']] as const) {
      directorySetting(name, '读取、监听并统计这些目录中的资料。填写 Vault 根目录下已存在的相对目录，多个目录用逗号分隔；第一项为默认保存位置，录入时可切换。留空沿用资料默认目录。', kind, capture[kind]);
    }
    const error = this.containerEl.createDiv({ cls: 'rw-form-error' }); error.setAttribute('role', 'alert');
    const message = this.containerEl.createDiv(); message.setAttribute('role', 'status');
    let saving = false;
    new Setting(this.containerEl).setName('应用目录设置').setDesc('统一保存以上目录配置并更新工作台。').addButton(button => button.setButtonText('应用目录设置').setCta().onClick(async () => {
      if (saving) return;
      error.setText(''); message.setText('');
      if (!progressHeading.trim() || /[\r\n#]/.test(progressHeading)) { error.setText('研究记录小节标题请输入单行文字，不包含 #。'); return; }
      const parsed = new Map<string, string[]>();
      for (const [key, draft] of drafts) {
        try { parsed.set(key, parseDirectoryDraft(draft.value)); }
        catch (reason) { error.setText(`${draft.name}：${reason instanceof Error ? reason.message : String(reason)}`); return; }
      }
      saving = true; button.setDisabled(true); controls.forEach(control => { control.disabled = true; });
      const patch: Partial<ResearchWorkbenchSettings> = { progressHeading: progressHeading.trim(), captureDirectories: { paper: parsed.get('paper')!, idea: parsed.get('idea')!, note: parsed.get('note')! } };
      scopeKeys.forEach(key => { patch[key] = parsed.get(key)!; });
      try { await plugin.saveSettings(patch); message.setText('目录设置已应用。'); }
      catch (reason) { error.setText(reason instanceof Error ? reason.message : String(reason)); }
      finally { saving = false; button.setDisabled(false); controls.forEach(control => { control.disabled = false; }); }
    }));
  }
}
