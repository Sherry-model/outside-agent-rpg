import {cinema} from '../../i18n/polish-1219.json';
import {wording} from '../../i18n/polish';
import {tr} from '../../i18n';
import {event} from './copy.json';

export const cueTrialHint=(hint?:string)=>hint===event.free;
export const cueEntry=()=>tr(event.entry);
const paragraph=(line:string)=>'<p>'+tr(line)+'</p>';
export function cueOpening(lines:string[]){
  return '<p class="order-hint">'+tr(event.hint)+'</p>'+paragraph(lines[0])+paragraph(wording(cinema))+paragraph(lines[2])+
    '<div class="cue-strip">'+lines.slice(3,6).map(paragraph).join('')+'</div>'+lines.slice(6).map(paragraph).join('');
}
export function cueResult(lines:string[]){
  const compare=event.choices.compare.result;
  if(lines[0]!==compare[0])return lines.map(paragraph).join('');
  const rows=lines.flatMap(line=>line.split('\n'));
  const frame=(start:number)=>'<div class="cue-frame">'+rows.slice(start,start+2).map(paragraph).join('')+'</div>';
  return rows.slice(0,4).map(paragraph).join('')+frame(4)+frame(6)+rows.slice(8).map(paragraph).join('');
}
