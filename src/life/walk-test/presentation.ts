import {tr} from '../../i18n';
import {event} from './copy.json';

const paragraph=(text:string)=>'<p>'+tr(text)+'</p>';
export function walkOpening(lines:string[]){
  return lines.map((line,i)=>i===2?'<div class="cue-strip">'+paragraph(line)+'</div>':paragraph(line)).join('')
    +'<p class="order-hint">'+tr(event.hint)+'</p>';
}

export function walkResult(lines:string[]){
  if(lines[2]!==event.choices.check.result[2])return lines.map(paragraph).join('');
  // Same second on two devices. Keep both records together even at phone width.
  const pair=lines.slice(2,4).map(line=>{
    const [screen,...message]=tr(line).split('　');
    return `<p><strong>${screen}</strong>　${message.join('　')}</p>`;
  }).join('');
  return lines.slice(0,2).map(paragraph).join('')+'<div class="walk-screens">'+pair+'</div>'+lines.slice(4).map(paragraph).join('');
}
