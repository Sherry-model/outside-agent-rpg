import {tr} from '../../i18n';
import {first,second} from './copy.json';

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
