import { Modal } from 'obsidian';
export class WritingFormModal extends Modal {
 protected saving=false; protected disposed=false; private error?:HTMLElement;
 protected actions(label:string,submit:()=>Promise<void>):void {
  this.error=this.contentEl.createDiv({cls:'rw-form-error',attr:{role:'alert'}});
  const actions=this.contentEl.createDiv({cls:'modal-button-container'});
  actions.createEl('button',{text:'取消'}).onclick=()=>this.close();
  const save=actions.createEl('button',{text:label,cls:'mod-cta'});save.dataset.action='save';
  save.onclick=async()=>{if(this.saving)return;this.saving=true;this.error!.setText('');
   const controls=Array.from(this.contentEl.querySelectorAll<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement|HTMLButtonElement>('input,textarea,select,button'));controls.forEach(c=>c.disabled=true);
   try{await submit();this.saving=false;if(!this.disposed)this.close();}
   catch(error){if(!this.disposed)this.error!.setText(error instanceof Error?error.message:String(error));}
   finally{this.saving=false;controls.forEach(c=>c.disabled=false);}
  };
 }
 protected field(label:string):HTMLElement{const el=this.contentEl.createEl('label',{cls:'rw-form-field'});el.createSpan({cls:'rw-form-label',text:label});return el;}
 close():void{if(!this.saving)super.close();}
 onClose():void{this.disposed=true;this.contentEl.empty();}
}
