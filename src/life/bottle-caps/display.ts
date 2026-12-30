import type {Choice,State} from '../../cognition/types';
import {weight} from '../../cognition/engine';
import {t,tr} from '../../i18n';
import {event} from './copy.json';
import {table,type Side} from './profile';

const ui=event.ui;
export class CapDraft {
  side?:Side;
  choices(s:State,choices:Choice[]){
    return s.instance.phase==='event'?choices.filter(c=>c.capacityExempt||this.side&&c.id.startsWith(table+'_'+this.side+'_')):[];
  }
  render(s:State,choices:Choice[]){
    const space=weight(s)+1-s.instance.context.capacity;
    const direction=(side:Side,key:number)=>
      `<button data-cap="${side}" aria-pressed="${side===this.side}"><kbd>${key}</kbd>
        <span>${tr(ui[side])}</span></button>`;
    return `<section class="cap-draft"><h2>${tr(ui.question)}</h2>
      <div class="cap-pair">${direction('left',1)}${direction('right',2)}</div>
      <p aria-live="polite">${this.side?tr(ui.selected,{cap:t(ui[this.side])}):tr(ui.empty)}</p>
      ${this.side?'<h2>'+tr(ui.recipient)+'</h2>':''}
      ${space>0?'<p class="capacity-warning">'+tr(space===1?ui.spaceOne:ui.space,{space})+'</p>':''}
      <div class="choices">${this.choices(s,choices).map((c,index)=>
        `<button class="choice" data-pilot-choice="${c.id}" ${space>0&&!c.capacityExempt?'disabled':''}>
        <kbd>${c.capacityExempt?5:3+index}</kbd><span class="choice-copy"><strong>${tr(c.text)}</strong>
        <small>${tr(c.hint)}</small></span></button>`).join('')}</div></section>`;
  }
}
