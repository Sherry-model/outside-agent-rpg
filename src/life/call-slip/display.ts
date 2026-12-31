import {t,tr} from '../../i18n';
import {escapeHtml as esc} from '../../cognition/help-ui';
import {days_tickets as desk,days_echo as pickup} from './copy.json';
import {callLines,nameError,type Call} from './rules';

const nameLine=(name:string)=>'<bdi class="desk-name" dir="auto">'+esc(name)+'</bdi>';
export function announce(call?:Call){
  const lines=[pickup.arrival,...callLines(call),pickup.turn,pickup.check,pickup.options];
  return lines.map(line=>line==='{name}'&&call?.mode==='custom'?nameLine(call.name):'<p>'+tr(line)+'</p>').join('');
}
export function stub(call?:Call){
  const mark=!call?desk.stubNumber:call.mode==='custom'?nameLine(call.name)
    :'<span class="desk-lamp" role="img" aria-label="'+tr(desk.stubLightAlt)+'"></span>';
  return `<aside class="desk-stub"><small>${tr(desk.stub)}</small>${mark}</aside>`;
}
export function foldedPaper(lines:string[]){
  return `<p>${tr(lines[0])}</p><section class="desk-paper"><strong>${tr(lines[1])}</strong>
    <small>${tr(lines[2])}</small><p>${tr(lines[3])}</p><small>${tr(lines[4])}</small><p>${tr(lines[5])}</p></section>`;
}

// One draft per mounted chapter. Only the two original choices can commit it.
export class DeskDraft {
  private mode:'number'|'custom'|'light'='number';
  private open=false;
  private value='';
  private attempted=false;
  private error(){return this.mode==='custom'?nameError(this.value):'';}
  private feedback(){return this.attempted||this.value?this.error():'';}
  private field(error:string){
    return `<label for="desk-name">${tr(desk.input)}</label>
      <textarea id="desk-name" rows="1" autocomplete="off" spellcheck="false" aria-describedby="desk-help desk-error" aria-invalid="${!!error}">
${esc(this.value)}</textarea>
      <button class="text-button" data-desk="example">${tr(desk.useExample)}</button>
      <small id="desk-help">${tr(desk.help)}</small><div id="desk-error" role="alert">${tr(error)}</div>`;
  }
  render(){
    const options=(['number','custom','light'] as const).map(k=>
      `<button type="button" data-desk="${k}" aria-pressed="${k===this.mode}">${tr(desk[k])}</button>`).join('');
    const error=this.feedback();
    const label=this.mode==='custom'&&this.value&&!error?nameLine(this.value.trim()):tr(desk[this.mode]);
    return `<section class="desk-call"><div class="desk-row"><strong>${this.open?tr(desk.stub):label}</strong>
      <button class="text-button" data-desk="toggle" aria-expanded="${this.open}">${tr(this.open?desk.fold:desk.edit)}</button></div>
      ${this.open?`<div class="desk-options">${options}</div>${this.mode==='custom'?this.field(error):''}`
        :error?`<div id="desk-error" role="alert">${tr(error)}</div>`:''}
      <small>${tr(desk.smallPrint)}</small></section>`;
  }
  input(field:HTMLTextAreaElement){
    this.value=field.value;
    const msg=this.feedback();
    field.setAttribute('aria-invalid',String(!!msg));
    field.parentElement!.querySelector('#desk-error')!.textContent=t(msg);
  }
  action(key:string,root:HTMLElement){
    if(key==='toggle')this.open=!this.open;
    else if(key==='example'){this.value=t(desk.example);this.attempted=false;}
    else if(key==='custom'||key==='number'||key==='light')this.mode=key;
    root.querySelector('.desk-call')!.outerHTML=this.render();
    const field=root.querySelector<HTMLTextAreaElement>('#desk-name');
    if(field){field.focus();if(key==='example')field.select();}
    else root.querySelector<HTMLButtonElement>(key==='toggle'?'[data-desk=toggle]':'[data-desk][aria-pressed=true]')?.focus();
  }
  submit(root:HTMLElement):Call|undefined|false{
    if(this.mode==='number')return;
    if(this.mode==='light')return {mode:'light'};
    if(this.error()){
      this.open=this.attempted=true;
      this.action('custom',root);
      return false;
    }
    return {mode:'custom',name:this.value.trim()};
  }
}
