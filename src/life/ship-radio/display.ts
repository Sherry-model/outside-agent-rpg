import {pendingSample} from '../rain/rules';
import {pin as rainPin} from '../bookings/copy.json';
import {pendingLetter} from '../half-dog/retained';
import {pin as letterPin} from '../half-dog/copy.json';
import type {State} from '../../cognition/types';
import {contextText} from '../../i18n/memory';
import {pendingShipLine} from './retained';
import {getLocale,t,tr} from '../../i18n';
import {first,second,pinPrompt as pin} from './copy.json';

export function shipOpening(node:string,blocks:string[]){
  const firstVisit=node==='ship_radio';
  const lines=blocks.flatMap(b=>b.split('\n'));
  const start=firstVisit?5:3;
  const paragraph=(text:string)=>'<p>'+tr(text)+'</p>';
  return lines.slice(0,start).map(paragraph).join('')+
    '<blockquote class="ship-receipt">'+lines.slice(start,start+(firstVisit?2:1)).map(paragraph).join('')+'</blockquote>'+
    lines.slice(start+(firstVisit?2:1)).map(paragraph).join('')+
    '<p class="order-hint">'+tr(firstVisit?first.hint:second.hint)+'</p>';
}

export function receiptActions(state:State){
  const dog=pendingLetter(state);
  const sample=pendingSample(state);
  if(!sample&&!dog&&!pendingShipLine(state))return '';
  if(sample?.pinned)return `<section class="receipt-pin" tabindex="-1"><p>${tr(rainPin.kept)}</p>
    <button class="primary" data-act="continue">${tr("继续")} ↵</button></section>`;
  const pinned=state.instance.context.items.find(i=>i.pinned);
  let preview='';
  if(pinned){
    const source=t(pinned.sourceLabel)+(pinned.memoryId?' / '+t('回想'):'');
    const text=Array.from(contextText(pinned).trim());
    const english=getLocale()==='en',limit=english?110:48;
    let excerpt=text.slice(0,limit).join('');
    if(text.length>limit){
      const complete=excerpt.match(english?/^.*[.!?][”’"]?(?=\s|$)/u:/^.*[。！？][”’]?/u)?.[0];
      if(complete)excerpt=complete;
      else{
        if(english&&!/\s/u.test(text[limit]))excerpt=excerpt.replace(/\s+\S*$/u,'');
        excerpt=excerpt.trimEnd().replace(/[，、；,;…]+$/u,'')+'…';
      }
    }
    preview=`<div class="old-pin"><strong>${tr(pin.current,{source})}</strong>
      ${excerpt?`<p>${tr(pin.excerpt,{excerpt})}</p>`:''}</div>
      <p>${tr(pin.swap)}</p>`;
  }
  return `<section class="receipt-pin" tabindex="-1">${preview}<p>${tr(sample?rainPin.hint:dog?letterPin.hint:pin.risk)}</p>
    <div class="pin-actions"><button class="primary" data-act="continue">${tr(pinned?pin.continueOccupied:pin.continueEmpty)} ↵</button>
    <button class="primary" data-pin-receipt${sample?'="rain"':dog?'="dog"':''}>${tr(sample?(pinned?rainPin.replace:rainPin.keep):dog?(pinned?letterPin.swap:letterPin.keep):(pinned?pin.replace:pin.pin))}</button></div></section>`;
}
